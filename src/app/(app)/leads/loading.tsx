import { Skeleton, SkeletonListCard, SkeletonPage, SkeletonTabs } from "@/components/Skeleton";

/** The Leads page's shape while it loads: header, green hero, four totals, tabs and search, filter pills, the list. */
export default function Loading() {
  return (
    <SkeletonPage label="Loading leads">
      <div className="sk-stack" style={{ maxWidth: "80rem", marginInline: "auto", width: "100%", gap: "var(--gap-page, 28px)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <Skeleton w="min(360px, 60%)" h={30} r={999} />
          <Skeleton w={112} h={40} r={12} />
        </div>
        <Skeleton h={230} r={18} />
        <div className="sk-stack" style={{ gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} h={62} r={12} />
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px 12px", marginTop: 4 }}>
            <SkeletonTabs n={5} />
            <Skeleton w={240} h={36} r={999} />
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {[96, 88, 84, 84, 64, 104, 96].map((w, i) => (
              <Skeleton key={i} w={w} h={30} r={999} />
            ))}
          </div>
          <SkeletonListCard rows={8} avatar title={false} />
        </div>
      </div>
    </SkeletonPage>
  );
}
