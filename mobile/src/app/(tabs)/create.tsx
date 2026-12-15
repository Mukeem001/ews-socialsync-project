import CreatePostScreen from "../../CreatePostScreen";
import { useWorkspace } from "../../WorkspaceContext";

export default function CreateRoute() {
  const { profileId } = useWorkspace();
  return <CreatePostScreen profileId={profileId} />;
}
