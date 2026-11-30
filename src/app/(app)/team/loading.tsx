import { SkeletonHead, SkeletonListCard, SkeletonPage, SkeletonStats, SkeletonTabs } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading your team">
      <SkeletonHead />
      <SkeletonTabs n={3} />
      <SkeletonStats cols={4} />
      <SkeletonListCard rows={6} avatar />
    </SkeletonPage>
  );
}
