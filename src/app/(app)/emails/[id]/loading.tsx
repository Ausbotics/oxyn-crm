import { Skeleton, SkeletonCard, SkeletonHead, SkeletonPage, SkeletonStats } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading email">
      <Skeleton w={70} h={14} />
      <SkeletonHead wide={300} />
      <SkeletonStats cols={3} />
      <SkeletonCard>
        <div className="sk-card-pad">
          <Skeleton h={14} />
          <Skeleton w="90%" h={14} />
          <Skeleton w="75%" h={14} />
          <Skeleton h={80} r={12} />
        </div>
      </SkeletonCard>
    </SkeletonPage>
  );
}
