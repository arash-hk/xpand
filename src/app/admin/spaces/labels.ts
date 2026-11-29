import type { SpaceType } from "@prisma/client";

export const spaceTypeLabel: Record<SpaceType, string> = {
  HOT_DESK: "میز اشتراکی",
  DEDICATED_DESK: "میز اختصاصی",
  PRIVATE_OFFICE: "اتاق خصوصی",
  MEETING_ROOM: "اتاق جلسات",
  VIRTUAL_OFFICE: "دفتر مجازی",
};

export const spaceTypes = Object.keys(spaceTypeLabel) as SpaceType[];

/** Space types that are rented monthly through a contract (meeting rooms are booked by the hour). */
export const contractableTypes: SpaceType[] = ["HOT_DESK", "DEDICATED_DESK", "PRIVATE_OFFICE", "VIRTUAL_OFFICE"];
