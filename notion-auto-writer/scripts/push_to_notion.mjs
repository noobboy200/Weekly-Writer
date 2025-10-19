import fs from 'fs';
import path from 'path';
import dayjs from 'dayjs';
import { Client } from '@notionhq/client';

const notion = new Client({ auth: process.env.NOTION_TOKEN });
const databaseId = process.env.NOTION_DATABASE_ID;
const parentPageId = process.env.NOTION_PARENT_PAGE_ID;

if (!process.env.NOTION_TOKEN) throw new Error('NOTION_TOKEN missing');
if (!databaseId && !parentPageId) throw new Error('Please set NOTION_DATABASE_ID or NOTION_PARENT_PAGE_ID');

const root = path.resolve(process.cwd());
const outDir = path.join(root, 'output');
const dateLabel = dayjs().format('YYYYMMDD');
const dateStr = dayjs().format('YYYY-MM-DD');

function mdToBlocks(md) {
  const lines = md.split('\n');
  const blocks = [];
  for (const line of lines) {
    if (line.startsWith('# ')) {
      blocks.push({ type: 'heading_1', heading_1: { rich_text: [{ type: 'text', text: { content: line.slice(2) } }] } });
    } else if (line.startsWith('## ')) {
      blocks.push({ type: 'heading_2', heading_2: { rich_text: [{ type: 'text', text: { content: line.slice(3) } }] } });
    } else if (line.startsWith('### ')) {
      blocks.push({ type: 'heading_3', heading_3: { rich_text: [{ type: 'text', text: { content: line.slice(4) } }] } });
    } else if (line.trim().startsWith('- ')) {
      blocks.push({ type: 'bulleted_list_item', bulleted_list_item: { rich_text: [{ type: 'text', text: { content: line.trim().slice(2) } }] } });
    } else if (line.trim().startsWith('> ')) {
      blocks.push({ type: 'quote', quote: { rich_text: [{ type: 'text', text: { content: line.trim().slice(2) } }] } });
    } else if (line.trim() === '') {
      // skip
    } else {
      blocks.push({ type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content: line } }] } });
    }
  }
  return blocks;
}

async function createParent() {
  const title = `每週知識補充報告_${dateStr}`;
  if (databaseId) {
    return await notion.pages.create({
      parent: { database_id: databaseId },
      properties: { Name: { title: [{ type: 'text', text: { content: title } }] } }
    });
  } else {
    return await notion.pages.create({
      parent: { page_id: parentPageId },
      properties: { title: { title: [{ type: 'text', text: { content: title } }] } }
    });
  }
}

async function appendBlocks(pageId, mdPath) {
  const md = fs.readFileSync(mdPath, 'utf8');
  const blocks = mdToBlocks(md);
  for (let i = 0; i < blocks.length; i += 80) {
    await notion.blocks.children.append({ block_id: pageId, children: blocks.slice(i, i+80) });
  }
}

async function createChild(parentId, title) {
  const res = await notion.pages.create({
    parent: { page_id: parentId },
    properties: { title: { title: [{ type: 'text', text: { content: title } }] } }
  });
  return res;
}

async function main() {
  const indexFile = path.join(outDir, `索引_${dateLabel}.md`);
  const topicAF = path.join(outDir, `主題A_${dateLabel}.md`);
  const topicBF = path.join(outDir, `主題B_${dateLabel}.md`);
  if (!fs.existsSync(topicAF) || !fs.existsSync(topicBF)) throw new Error('Missing generated topics in /output');

  const parent = await createParent();
  await appendBlocks(parent.id, indexFile);

  const topicAChild = await createChild(parent.id, '主題 A');
  await appendBlocks(topicAChild.id, topicAF);

  const topicBChild = await createChild(parent.id, '主題 B');
  await appendBlocks(topicBChild.id, topicBF);

  console.log('Pushed to Notion successfully:', parent.id);
}

main().catch(e => { console.error(e); process.exit(1); });
