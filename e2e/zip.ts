const endOfDirectory = Buffer.from('PK\x05\x06', 'latin1');
const entryCountOffset = 10;

export function countZipEntries(zip: Buffer) {
  const end = zip.lastIndexOf(endOfDirectory);
  if (end < 0) throw new Error('the file is not a complete zip');
  return zip.readUInt16LE(end + entryCountOffset);
}
