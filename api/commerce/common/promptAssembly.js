// Ported from commerce-common/commerce_common/skills.py & prompt_assembly.py (Apache-2.0)

import fs from "node:fs";
import path from "node:path";

export function loadSkills(skillsDir) {
  if (!fs.existsSync(skillsDir)) return [];
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  const skills = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith("_")) continue;
    const skillPath = path.join(skillsDir, entry.name, "SKILL.md");
    if (!fs.existsSync(skillPath)) continue;
    const raw = fs.readFileSync(skillPath, "utf8");
    const { name, description, body } = parseFrontmatter(raw, entry.name);
    skills.push({ id: entry.name, name, description, body });
  }
  return skills.sort((a, b) => a.id.localeCompare(b.id));
}

function parseFrontmatter(raw, fallbackName) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    return { name: fallbackName, description: "", body: raw.trim() };
  }
  const fm = match[1];
  const body = match[2].trim();
  const nameMatch = fm.match(/^name:\s*(.+)$/m);
  const descMatch = fm.match(/^description:\s*(.+)$/m);
  return {
    name: nameMatch ? nameMatch[1].trim() : fallbackName,
    description: descMatch ? descMatch[1].trim() : "",
    body,
  };
}

export function formatSkillsPrompt(skills) {
  if (!skills.length) return "";
  const lines = ["## Available Flows (Skills)"];
  for (const s of skills) {
    lines.push(`### ${s.name}`);
    if (s.description) lines.push(s.description);
    lines.push(s.body);
  }
  return lines.join("\n\n");
}

export function buildSystemBlocks(staticPrompt, skillsPrompt) {
  const fullStatic = skillsPrompt ? `${staticPrompt}\n\n${skillsPrompt}` : staticPrompt;
  return [
    {
      type: "text",
      text: fullStatic,
      cache_control: { type: "ephemeral" },
    },
  ];
}

export function buildDynamicContextMessage(fence, contextObj, userText) {
  const fencedContext = fence.wrapJson(contextObj);
  return `${fencedContext}\n\n${userText}`;
}
