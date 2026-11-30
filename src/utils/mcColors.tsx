import React from 'react';

const MC_COLOR_MAP: Record<string, string> = {
  '0': '#000000',
  '1': '#0000AA',
  '2': '#00AA00',
  '3': '#00AAAA',
  '4': '#AA0000',
  '5': '#AA00AA',
  '6': '#FFAA00',
  '7': '#AAAAAA',
  '8': '#555555',
  '9': '#5555FF',
  a: '#55FF55',
  b: '#55FFFF',
  c: '#FF5555',
  d: '#FF55FF',
  e: '#FFFF55',
  f: '#FFFFFF',
};

export interface McSegment {
  text: string;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
}

export function stripMinecraftColors(input: string): string {
  return input.replace(/[§&][0-9a-fklmnor]/gi, '');
}

export function parseMinecraftColors(input: string): McSegment[] {
  const segments: McSegment[] = [];
  let currentColor = '#E2E8F0';
  let bold = false;
  let italic = false;
  let underline = false;
  let strikethrough = false;
  let buffer = '';

  const flush = () => {
    if (buffer.length > 0) {
      segments.push({
        text: buffer,
        color: currentColor,
        bold,
        italic,
        underline,
        strikethrough,
      });
      buffer = '';
    }
  };

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if ((ch === '§' || ch === '&') && i + 1 < input.length) {
      const code = input[i + 1].toLowerCase();
      if (MC_COLOR_MAP[code]) {
        flush();
        currentColor = MC_COLOR_MAP[code];
        bold = false;
        italic = false;
        underline = false;
        strikethrough = false;
        i++;
        continue;
      }
      if (code === 'l') {
        flush();
        bold = true;
        i++;
        continue;
      }
      if (code === 'o') {
        flush();
        italic = true;
        i++;
        continue;
      }
      if (code === 'n') {
        flush();
        underline = true;
        i++;
        continue;
      }
      if (code === 'm') {
        flush();
        strikethrough = true;
        i++;
        continue;
      }
      if (code === 'r') {
        flush();
        currentColor = '#E2E8F0';
        bold = false;
        italic = false;
        underline = false;
        strikethrough = false;
        i++;
        continue;
      }
      if (code === 'k') {
        i++;
        continue;
      }
    }
    buffer += ch;
  }

  flush();
  return segments;
}

export const MinecraftFormattedText: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => {
  const segments = parseMinecraftColors(text);
  return (
    <span className={className}>
      {segments.map((seg, idx) => (
        <span
          key={idx}
          style={{
            color: seg.color,
            fontWeight: seg.bold ? 700 : 400,
            fontStyle: seg.italic ? 'italic' : 'normal',
            textDecoration:
              [seg.underline ? 'underline' : '', seg.strikethrough ? 'line-through' : '']
                .filter(Boolean)
                .join(' ') || 'none',
          }}
        >
          {seg.text}
        </span>
      ))}
    </span>
  );
};

export const MC_COLOR_SWATCHES = [
  { code: '&a', label: 'Verde', hex: '#55FF55' },
  { code: '&b', label: 'Aqua', hex: '#55FFFF' },
  { code: '&c', label: 'Rojo', hex: '#FF5555' },
  { code: '&e', label: 'Amarillo', hex: '#FFFF55' },
  { code: '&6', label: 'Oro', hex: '#FFAA00' },
  { code: '&d', label: 'Rosa', hex: '#FF55FF' },
  { code: '&f', label: 'Blanco', hex: '#FFFFFF' },
  { code: '&7', label: 'Gris', hex: '#AAAAAA' },
  { code: '&l', label: 'Negrita', hex: '#E2E8F0' },
  { code: '&r', label: 'Reset', hex: '#94A3B8' },
];
