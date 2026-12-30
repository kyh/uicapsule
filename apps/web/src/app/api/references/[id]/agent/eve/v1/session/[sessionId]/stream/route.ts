import { referenceBuildStream } from "@repo/service/agent-build/build-stream";

/**
 * A reference's agent build as eve's session stream, for its owner. The path mirrors eve's own
 * (`/eve/v1/session/:id/stream`) under the reference, so the page's `useEveAgent` reads it with
 * `baseUrl` set to `/api/references/<id>/agent`. A read ends with eve's renewable lease, well
 * inside a function's time limit, and the client reconnects from its cursor.
 */
export const GET = async (
  request: Request,
  { params }: RouteContext<"/api/references/[id]/agent/eve/v1/session/[sessionId]/stream">,
) => {
  const { id, sessionId } = await params;

  return await referenceBuildStream(request, id, sessionId);
};
