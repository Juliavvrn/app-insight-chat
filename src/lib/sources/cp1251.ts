// TenderGuru работает в кодировке windows-1251; серверная среда не умеет её декодировать сама.
const EXTRA: Record<number, string> = {
  0x84: "„", 0x85: "…", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x96: "–", 0x97: "—",
  0xa0: " ", 0xa8: "Ё", 0xab: "«", 0xb8: "ё", 0xb9: "№", 0xbb: "»",
};

export function decodeCp1251(bytes: Uint8Array): string {
  const parts: string[] = [];
  let chunk = "";
  for (const byte of bytes) {
    if (byte < 0x80) chunk += String.fromCharCode(byte);
    else if (byte >= 0xc0) chunk += String.fromCharCode(0x410 + byte - 0xc0);
    else chunk += EXTRA[byte] ?? " ";
    if (chunk.length > 8192) {
      parts.push(chunk);
      chunk = "";
    }
  }
  parts.push(chunk);
  return parts.join("");
}

export function encodeCp1251Query(text: string): string {
  let out = "";
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (/[A-Za-z0-9_.-]/.test(char)) out += char;
    else if (char === " ") out += "+";
    else if (code < 0x80) out += `%${code.toString(16).toUpperCase().padStart(2, "0")}`;
    else if (code >= 0x410 && code <= 0x44f) out += `%${(0xc0 + code - 0x410).toString(16).toUpperCase()}`;
    else if (char === "Ё") out += "%A8";
    else if (char === "ё") out += "%B8";
  }
  return out;
}
