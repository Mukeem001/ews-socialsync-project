import PostsScreen from "../../PostsScreen";
import { useWorkspace } from "../../WorkspaceContext";

export default function PostsRoute() {
  const { profileId } = useWorkspace();
  return <PostsScreen profileId={profileId} />;
}
