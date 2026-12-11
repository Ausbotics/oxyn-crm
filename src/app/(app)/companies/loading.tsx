import { SkeletonHead, SkeletonListCard, SkeletonPage } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading companies">
      <SkeletonHead />
      <SkeletonListCard rows={8} />
    </SkeletonPage>
  );
}
