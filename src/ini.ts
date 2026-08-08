export class IniError extends Error {
  line: number;

  constructor(message: string, line: number) {
    super(`${message} at line ${line}`);
    this.name = 'IniError';
    this.line = line;
  }
}

export type IniDocument = Map<string, Map<string, string>>;

export function parseIni(text: string): IniDocument {
  const doc: IniDocument = new Map();
  const lines = text.split(/\r?\n/);
  let current: string | null = null;

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const line = raw.trim();
    if (line === '' || line.startsWith(';') || line.startsWith('#')) {
      continue;
    }

    if (line.startsWith('[')) {
      if (!line.endsWith(']')) {
        throw new IniError('section header is missing a closing bracket', index + 1);
      }
      const name = line.slice(1, -1).trim();
      if (name === '') {
        throw new IniError('section name is empty', index + 1);
      }
      if (doc.has(name)) {
        throw new IniError(`duplicate section '${name}'`, index + 1);
      }
      current = name;
      doc.set(name, new Map());
      continue;
    }

    const equals = line.indexOf('=');
    if (equals <= 0) {
      throw new IniError('expected key = value', index + 1);
    }
    if (current === null) {
      throw new IniError('key appears before any section', index + 1);
    }

    const key = line.slice(0, equals).trim();
    const value = line.slice(equals + 1).trim();
    if (key === '') {
      throw new IniError('key is empty', index + 1);
    }

    const section = doc.get(current);
    if (!section) {
      throw new IniError('section lookup failed', index + 1);
    }
    if (section.has(key)) {
      throw new IniError(`duplicate key '${key}'`, index + 1);
    }
    section.set(key, value);
  }

  return doc;
}
