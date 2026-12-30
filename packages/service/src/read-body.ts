/** A request's or a response's body, or null when it is larger than `limit` bytes. */
export const readBody = async (request: Pick<Request, "body" | "headers">, limit: number) => {
  if (Number(request.headers.get("content-length") ?? 0) > limit) {
    return null;
  }

  if (!request.body) {
    return Buffer.alloc(0);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];

  const drain: (size: number) => Promise<boolean> = async (size) => {
    const chunk: { done: boolean; value?: unknown } = await reader.read();

    if (chunk.done) {
      return true;
    }

    const { value } = chunk;

    if (!(value instanceof Uint8Array)) {
      throw new TypeError("The request body is not a byte stream");
    }

    const total = size + value.byteLength;

    if (total > limit) {
      await reader.cancel();

      return false;
    }

    chunks.push(value);

    return await drain(total);
  };

  return (await drain(0)) ? Buffer.concat(chunks) : null;
};
