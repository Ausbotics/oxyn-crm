import { SkeletonHead, SkeletonListCard, SkeletonPage, SkeletonStats } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading">
      <SkeletonHead wide={260} />
      <SkeletonStats cols={5} />
      <div className="sk-grid2">
        <SkeletonListCard rows={5} />
        <SkeletonListCard rows={5} />
      </div>
    </SkeletonPage>
  );
}
