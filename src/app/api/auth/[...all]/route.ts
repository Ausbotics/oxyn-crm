import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth/auth";

export const dynamic = "force-dynamic";

const handler = async (req: Request) => {
  const { GET, POST } = toNextJsHandler(await getAuth());
  return req.method === "GET" ? GET(req) : POST(req);
};

export { handler as GET, handler as POST };
