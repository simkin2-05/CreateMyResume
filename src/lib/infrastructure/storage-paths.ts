import path from "node:path";
import { RUNTIME_DATA_DIRECTORY } from "@/lib/constants";

export function getRuntimeDataPath(...pathSegments: string[]) {
  return path.join(
    /*turbopackIgnore: true*/ process.cwd(),
    RUNTIME_DATA_DIRECTORY,
    ...pathSegments
  );
}

export function getUserStoragePath(userId: string, ...pathSegments: string[]) {
  return getRuntimeDataPath("users", userId, ...pathSegments);
}
