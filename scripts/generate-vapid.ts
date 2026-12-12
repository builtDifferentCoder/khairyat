import { generateKeyPairSync } from "node:crypto";

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const coordinates = publicKey.export({ format: "jwk" });
const { d } = privateKey.export({ format: "jwk" });
if (!coordinates.x || !coordinates.y || !d) throw new Error("Could not export the VAPID key pair.");
const point = Buffer.concat([Buffer.from([4]), Buffer.from(coordinates.x, "base64url"), Buffer.from(coordinates.y, "base64url")]);
console.log(`VAPID_PUBLIC_KEY=${point.toString("base64url")}\nVAPID_PRIVATE_KEY=${d}\nVAPID_SUBJECT=mailto:hello@khairyat.com`);
