function readEnv(name: string, fallback = "") {
  return process.env[name]?.trim() || fallback;
}

export const env = {
  appName: "esg-supply-chain",
  port: Number(readEnv("PORT", "8787")),
  frontendOrigin: readEnv("FRONTEND_ORIGIN", "http://localhost:5173"),
  pinataJwt: readEnv("PINATA_JWT"),
  pinataGateway: readEnv("PINATA_GATEWAY", "https://gateway.pinata.cloud/ipfs"),
};
