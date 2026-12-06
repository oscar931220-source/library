#!/usr/bin/env node
/*
  從 NTU COOL（Canvas LMS）抓取目前修課的作業，寫入 data/cool.json。

  需要環境變數：
    COOL_TOKEN  NTU COOL 存取權杖（帳號 → 設定 → 新增存取權杖）
  選用：
    COOL_BASE   預設 https://cool.ntu.edu.tw
    COOL_KEEP_DAYS  保留幾天前已截止的作業，預設 30

  用法：COOL_TOKEN=xxxx node scripts/sync-cool.mjs
*/

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const BASE = (process.env.COOL_BASE || "https://cool.ntu.edu.tw").replace(/\/+$/, "");
const TOKEN = process.env.COOL_TOKEN || "";
const KEEP_DAYS = Number(process.env.COOL_KEEP_DAYS || 30);
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "cool.json");

if (!TOKEN) {
  console.log("::warning::沒有設定 COOL_TOKEN，略過 NTU COOL 同步。請到 repo 的 Settings → Secrets and variables → Actions 新增 COOL_TOKEN。");
  process.exit(0);
}

/** 呼叫 Canvas API，自動處理分頁（Link: rel="next"） */
async function getAll(url) {
  const results = [];
  let next = `${BASE}${url}`;
  while (next) {
    const res = await fetch(next, { headers: { Authorization: `Bearer ${TOKEN}`, Accept: "application/json" } });
    if (!res.ok) {
      const err = new Error(`${res.status} ${res.statusText} — ${next}`);
      err.status = res.status;
      throw err;
    }
    const page = await res.json();
    results.push(...(Array.isArray(page) ? page : [page]));
    const link = res.headers.get("link") || "";
    const m = link.split(",").map(s => s.trim()).find(s => s.endsWith('rel="next"'));
    next = m ? m.slice(m.indexOf("<") + 1, m.indexOf(">")) : null;
  }
  return results;
}

/** 把 UTC 時間轉成台灣時間字串 YYYY-MM-DDTHH:MM（網頁以這個格式顯示） */
function toTaipei(iso) {
  if (!iso) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Taipei",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date(iso)).map(p => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

async function main() {
  const courses = await getAll("/api/v1/courses?enrollment_state=active&per_page=100");
  console.log(`找到 ${courses.length} 門進行中的課程`);

  const cutoff = Date.now() - KEEP_DAYS * 86400000;
  const assignments = [];

  for (const course of courses) {
    if (!course.id || course.access_restricted_by_date) continue;
    const courseName = course.name || course.course_code || `課程 ${course.id}`;
    let list;
    try {
      list = await getAll(`/api/v1/courses/${course.id}/assignments?per_page=100&include[]=submission&order_by=due_at`);
    } catch (err) {
      console.log(`  略過「${courseName}」：${err.message}`);
      continue;
    }

    let kept = 0;
    for (const a of list) {
      if (a.published === false) continue;
      if (a.due_at && new Date(a.due_at).getTime() < cutoff) continue;
      const sub = a.submission || {};
      const submitted = !!sub.submitted_at || ["submitted", "graded", "pending_review"].includes(sub.workflow_state);
      assignments.push({
        id: `cool-${a.id}`,
        title: a.name || "（未命名作業）",
        courseName,
        courseId: course.id,
        due: toTaipei(a.due_at),
        url: a.html_url || "",
        points: a.points_possible ?? null,
        submitted
      });
      kept++;
    }
    console.log(`  ${courseName}：${kept} 項作業`);
  }

  assignments.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || a.id.localeCompare(b.id));

  // 作業內容沒變就不改檔，避免每次都產生 commit
  let previous = null;
  try { previous = JSON.parse(await readFile(OUT, "utf8")); } catch { /* first run */ }
  if (previous && JSON.stringify(previous.assignments) === JSON.stringify(assignments)) {
    console.log("作業沒有變化，不更新檔案。");
    return;
  }

  await writeFile(OUT, JSON.stringify({ syncedAt: new Date().toISOString(), assignments }, null, 2) + "\n");
  console.log(`已寫入 ${assignments.length} 項作業到 data/cool.json`);
}

main().catch(err => {
  if (err.status === 401) console.error("::error::NTU COOL 拒絕了這個 token（401）。token 可能過期或打錯，請重新產生並更新 COOL_TOKEN。");
  else console.error(`::error::同步失敗：${err.message}`);
  process.exit(1);
});
