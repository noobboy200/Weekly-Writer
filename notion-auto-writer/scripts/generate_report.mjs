import fs from 'fs';
import path from 'path';
import dayjs from 'dayjs';
import OpenAI from 'openai';

const DATE = dayjs().format('YYYY-MM-DD');
const root = path.resolve(process.cwd());
const outDir = path.join(root, 'output');
const srcDir = path.join(root, 'sources');

if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

function haveLocalSources() {
  return fs.existsSync(path.join(srcDir, 'TopicA.md')) && fs.existsSync(path.join(srcDir, 'TopicB.md'));
}

async function llmGenerate(title, minChars = 25000) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY missing and no local sources found.');
  const openai = new OpenAI({ apiKey });

  const sys = `你是一位產業研究員與白皮書寫作者，必須以正式、結構化、可落地的語氣撰寫。`;
  const user = `請以白皮書格式撰寫主題：「${title}」，並確保長度至少 ${minChars} 字元。`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "system", content: sys }, { role: "user", content: user }],
    temperature: 0.4
  });

  return completion.choices[0].message.content;
}

async function main() {
  const dateLabel = dayjs().format('YYYYMMDD');
  let topicA = process.env.TOPIC_A || '主題 A（請設定 TOPIC_A）';
  let topicB = process.env.TOPIC_B || '主題 B（請設定 TOPIC_B）';

  let A, B;
  if (haveLocalSources()) {
    A = fs.readFileSync(path.join(srcDir, 'TopicA.md'), 'utf8');
    B = fs.readFileSync(path.join(srcDir, 'TopicB.md'), 'utf8');
  } else {
    A = await llmGenerate(topicA);
    B = await llmGenerate(topicB);
  }

  fs.writeFileSync(path.join(outDir, `主題A_${dateLabel}.md`), `# ${topicA}\n\n` + A, 'utf8');
  fs.writeFileSync(path.join(outDir, `主題B_${dateLabel}.md`), `# ${topicB}\n\n` + B, 'utf8');
  fs.writeFileSync(path.join(outDir, `索引_${dateLabel}.md`), `# 每週知識補充報告｜${DATE}\n\n- 主題 A｜${topicA}\n- 主題 B｜${topicB}\n`, 'utf8');

  console.log('Generated files in /output');
}

main().catch(e => { console.error(e); process.exit(1); });
