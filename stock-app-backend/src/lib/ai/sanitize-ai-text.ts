export function sanitizeAiText(text: string, fallback = '') {
  const clean = (text || fallback)
    .replace(/\r\n/g, '\n')
    .replace(/[#*]/g, '')
    .replace(/^[ \t]*[-•]+\s*/gm, '')
    .replace(/\s-\s/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();

  return clean || fallback;
}
