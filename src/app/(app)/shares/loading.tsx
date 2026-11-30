import { SkeletonHead, SkeletonListCard, SkeletonPage, SkeletonTabs } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading shared items">
      <SkeletonHead wide={140} />
      <SkeletonTabs n={2} />
      <SkeletonListCard rows={5} />
    </SkeletonPage>
  );
}
