import { adminApi } from "./api/admin";
import { auditApi } from "./api/audit";
import { authApi } from "./api/auth";
import { advertisingApi } from "./api/advertising";
import { catalogApi } from "./api/catalog";
import { customerApi } from "./api/customer";
import { eventDetailApi } from "./api/event-detail";
import { faqApi } from "./api/faqs";
import { mediaApi } from "./api/media";
import { searchApi } from "./api/search";
import { sellerApi } from "./api/seller";
import { experimentApi } from "./api/experiment";
import { onboardingApi } from "./api/onboarding";
import { outfitApi } from "./api/outfit";
import { homePlacementApi } from "./api/home-placements";
import { marketDisplayApi } from "./api/market-display";
import { inquiryApi } from "./api/inquiries";

export const api = {
  ...catalogApi,
  ...eventDetailApi,
  ...searchApi,
  ...authApi,
  ...customerApi,
  ...faqApi,
  ...mediaApi,
  ...advertisingApi,
  ...sellerApi,
  ...adminApi,
  ...experimentApi,
  ...auditApi,
  ...onboardingApi,
  ...outfitApi,
  ...homePlacementApi,
  ...marketDisplayApi,
  ...inquiryApi,
};
