import { AdaptiveListPage } from "@/components/adaptive-list-page";

export const AdaptiveListStory = () => (
  <AdaptiveListPage
    compactBackHref="/workspaces"
    compactBackLabel="All workspaces"
    context="WORKSPACE"
    pageTitle="Design"
    userName="Alex"
  >
    <section style={{ flex: "none", height: 1200 }}>
      <h1>Design</h1>
    </section>
  </AdaptiveListPage>
);
