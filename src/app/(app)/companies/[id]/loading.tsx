import { Skeleton, SkeletonCard, SkeletonHead, SkeletonPage } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading company">
      <Skeleton w={70} h={14} />
      <SkeletonHead wide={300} />
      <SkeletonCard>
        <div className="sk-card-pad">
          <Skeleton h={14} />
          <Skeleton w="90%" h={14} />
          <Skeleton w="75%" h={14} />
        </div>
      </SkeletonCard>
    </SkeletonPage>
  );
}
