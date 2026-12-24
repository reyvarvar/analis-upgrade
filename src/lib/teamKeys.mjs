export const teamKeys = ['FOOTBALL_DATA_KEY', 'ODDS_API_KEY', 'API_FOOTBALL_KEY'];
export const personalKeys = ['DEEPSEEK_API_KEY', 'GEMINI_API_KEY'];

function token(value) {
  const clean = value?.trim() || '';
  if (!/^[a-zA-Z0-9_.=-]{0,512}$/.test(clean))
    throw Error('Periksa format key. Masukkan token saja, tanpa spasi atau awalan.');
  return clean;
}

// Only accept team keys. Never inherit AI credentials, quotas or arbitrary env.
export function readTeam(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.trim().match(/^([A-Z_]+)\s*=\s*(.*)$/);
    if (match && teamKeys.includes(match[1]))
      values[match[1]] = token(match[2].replace(/^(['"])(.*)\1$/, '$2'));
  }
  if (!values.FOOTBALL_DATA_KEY) throw Error('FOOTBALL_DATA_KEY belum ada di file tim.');
  return values;
}

export function localConfig(values, deepseekLimit = 0) {
  const limit = Number(deepseekLimit);
  if (!Number.isInteger(limit) || limit < 0 || limit > 500)
    throw Error('Batas DeepSeek harus 0 sampai 500.');
  if (!token(values.FOOTBALL_DATA_KEY)) throw Error('Isi key Football-Data untuk jadwal.');
  return [...teamKeys, ...personalKeys]
    .map(name => name + '=' + token(values[name]) + '\n').join('') +
    'DEEPSEEK_REQUEST_LIMIT=' + limit + '\nGEMINI_REQUEST_LIMIT=0\n';
}
