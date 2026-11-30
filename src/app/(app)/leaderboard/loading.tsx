import { Skeleton, SkeletonHead, SkeletonListCard, SkeletonPage } from "@/components/Skeleton";

export default function Loading() {
  return (
    <SkeletonPage label="Loading the leaderboard">
      <div className="sk-split">
        <div className="sk-split-main">
          <SkeletonHead wide={200} />
          <SkeletonListCard rows={8} avatar />
        </div>
        <div className="sk-split-side">
          <div className="sk-card">
            <div className="sk-card-pad">
              <Skeleton w={120} h={16} />
              <Skeleton h={12} />
              <Skeleton w="80%" h={12} />
              <Skeleton h={40} r={12} />
            </div>
          </div>
        </div>
      </div>
    </SkeletonPage>
  );
}
