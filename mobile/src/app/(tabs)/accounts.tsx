import SocialAccountsScreen from "../../SocialAccountsScreen";
import { useWorkspace } from "../../WorkspaceContext";

export default function AccountsRoute() {
  const { profileId } = useWorkspace();
  return <SocialAccountsScreen profileId={profileId} />;
}
