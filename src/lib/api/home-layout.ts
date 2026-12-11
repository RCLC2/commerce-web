import { z } from "zod";
import { requestParsed, requestVoid } from "../api-client";
import { homeScreenSchema } from "./home-screen";

const path = "/api/v1/admin/home-screen/layout";
const sectionsSchema = z.array(z.string());
const homeLayoutSchema = z.object({
  version: z.number().int().nonnegative(),
  supported_sections: sectionsSchema,
  draft: sectionsSchema,
  has_draft: z.boolean(),
  published: sectionsSchema,
  published_revision_id: z.number().int().nonnegative(),
  history: z.array(z.object({
    id: z.number().int().positive(),
    sections: sectionsSchema,
    actor_id: z.number().int().nonnegative(),
    restored_from_id: z.number().int().positive().optional(),
    published_at: z.string(),
  })),
});

export const homeLayoutApi = {
  settings: (token: string) => requestParsed(homeLayoutSchema, path, { token }),
  preview: (token: string, sections: string[]) => {
    const query = new URLSearchParams();
    for (const section of sections) query.append("section", section);
    return requestParsed(homeScreenSchema, `${path}/preview?${query}`, { token });
  },
  saveDraft: (token: string, expectedVersion: number, sections: string[]) =>
    requestVoid(`${path}/draft`, { token, method: "PUT", body: JSON.stringify({ expected_version: expectedVersion, sections }) }),
  publish: (token: string, expectedVersion: number) =>
    requestVoid(`${path}/publish`, { token, method: "POST", body: JSON.stringify({ expected_version: expectedVersion }) }),
  restore: (token: string, expectedVersion: number, revisionID: number) =>
    requestVoid(`${path}/restore`, { token, method: "POST", body: JSON.stringify({ expected_version: expectedVersion, revision_id: revisionID }) }),
};
