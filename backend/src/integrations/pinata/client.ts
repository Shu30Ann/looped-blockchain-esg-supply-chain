import { env } from "../../config/env.js";

export function getPinataAuthHeaders() {
  if (!env.pinataJwt) {
    throw new Error("PINATA_JWT is not configured on the backend.");
  }

  return {
    Authorization: `Bearer ${env.pinataJwt}`,
  };
}
