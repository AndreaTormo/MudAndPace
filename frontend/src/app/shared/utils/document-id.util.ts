const DNI_CONTROL_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const NIE_PREFIX_VALUES: Record<string, string> = { X: '0', Y: '1', Z: '2' };

export function normalizeDocumentId(value: string): string {
  return value.trim().toUpperCase().replace(/[\s-]/g, '');
}

export function isValidDocumentId(value: string): boolean {
  const documentId = normalizeDocumentId(value);
  const dniMatch = /^(\d{8})([A-Z])$/.exec(documentId);

  if (dniMatch) {
    return DNI_CONTROL_LETTERS[Number(dniMatch[1]) % 23] === dniMatch[2];
  }

  const nieMatch = /^([XYZ])(\d{7})([A-Z])$/.exec(documentId);
  if (nieMatch) {
    const number = Number(`${NIE_PREFIX_VALUES[nieMatch[1]]}${nieMatch[2]}`);
    return DNI_CONTROL_LETTERS[number % 23] === nieMatch[3];
  }

  return /^[A-Z0-9]{5,20}$/.test(documentId);
}

export function isValidEmail(value: string): boolean {
  return (
    value.length <= 254 &&
    /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/.test(
      value
    )
  );
}
