export const neutralShareCard = {
  title: '小树荫助手',
  path: '/pages/family-entry/index',
  imageUrl: '/pages/parent-invite/share-card.png',
};

export type ParentInviteShareContent = typeof neutralShareCard & { promise?: Promise<typeof neutralShareCard> };
