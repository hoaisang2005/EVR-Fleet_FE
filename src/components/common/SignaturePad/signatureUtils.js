export const isSignatureImage = (value) =>
  typeof value === 'string' && value.trim().startsWith('data:image/');
