import { SkeletonHead, SkeletonListCard, SkeletonPage, SkeletonTabs } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading notifications">
      <SkeletonHead wide={200} />
      <SkeletonTabs n={4} />
      <SkeletonListCard rows={7} title={false} avatar />
    </SkeletonPage>
  );
}
