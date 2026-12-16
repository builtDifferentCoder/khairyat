// @vitest-environment node
import {issueShare,validShare,legacyUntil} from "@/lib/checkin/share-code";
import {expect,it,vi} from "vitest";
import {authOrigin,browserPolicy,limitedJson,limitedText} from "@/lib/security";
import {scrubEvent} from "@/lib/monitoring/scrub";

it("ties shared links to their owner and expiry and retires unsigned links",()=>{
  const token=issueShare("7Kp2vQ9a","a",legacyUntil,"fixture");
  expect(validShare(token,"a",legacyUntil,"fixture")).toBe(true);
  expect(validShare(token,"b",legacyUntil,"fixture")).toBe(false);
  expect(validShare(token,"a",legacyUntil+15*86400000,"fixture")).toBe(false);
  expect(validShare("7Kp2vQ9a","a",legacyUntil,"fixture")).toBe(false);
});

it("pins hosted OAuth to the canonical host",()=>{
  vi.stubEnv("VERCEL","1");
  try { expect(authOrigin("https://wrong.example")).toBe("https://khairyat.com"); }
  finally { vi.unstubAllEnvs(); }
});

it("permits nonce-bearing scripts without inline or eval exceptions in production",()=>{
  const policy=browserPolicy("random",false);
  expect(policy.split("; ").find(item=>item.startsWith("script-src "))).toContain("'nonce-random'");
  expect(policy).not.toMatch(/script-src[^;]*unsafe/);
  expect(policy).toContain("frame-ancestors 'none'");
});

it("limits streamed bytes even without declared lengths",async()=>{
  const req=(body:string)=>new Request("https://example.test",{method:"POST",body});
  expect(await limitedText(req("abcd"),4)).toBe("abcd");
  expect(await limitedText(req("ééé"),4)).toBeNull();
  expect(await limitedJson(req('{"valid":true}'))).toEqual({valid:true});
  expect(await limitedJson(req('{"valid":true}'),5)).toBeNull();
});

it("discards personal text, credentials and trace fields from Sentry",()=>{
  const sample="private-handle person@example.test password private-key chat-content secret-token";
  const clean=scrubEvent({type:undefined,message:sample,user:{username:sample},extra:{sample},request:{url:sample},
    breadcrumbs:[{message:sample}],tags:{push_step:"save",push_problem:sample},
    exception:{values:[{value:sample,type:sample,stacktrace:{frames:[{filename:sample,vars:{sample},lineno:40}]}}]}});
  expect(JSON.stringify(clean)).not.toMatch(/private|example|password|chat-content|secret-token/);
  expect(clean.tags).toEqual({push_step:"save"});
});
