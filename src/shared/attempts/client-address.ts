/**
 * The address of who makes the request. Google adds it at the end of the
 * header; whatever comes before was written by the client.
 */
export function clientAddress(request: any): string {
  const forwarded = String(request.headers['x-forwarded-for'] ?? '');
  return (
    forwarded.split(',').at(-1)?.trim() || request.socket?.remoteAddress || ''
  );
}
