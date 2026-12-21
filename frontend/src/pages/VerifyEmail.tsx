import { useEffect, type ReactElement } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Refusal } from "../components/Refusal";
import { Button } from "../components/ui/Button";
import { useConfirmEmail, useJoinInvitedCompany } from "../lib/verification";
import { useAuth } from "../store/auth";

/**
 * Where the emailed link lands (AGENT.md §8). Confirming is a button, not the
 * page load, so a mail scanner opening the link cannot use it up. Signed in,
 * the person then joins the company that invited them; otherwise they join at
 * their next sign-in.
 */
export default function VerifyEmail(): ReactElement {
  const [params] = useSearchParams();
  const linkToken = params.get("token") ?? "";
  const signedIn = useAuth((s) => !!s.token);
  const confirm = useConfirmEmail();
  const join = useJoinInvitedCompany();
  const navigate = useNavigate();

  useEffect(() => {
    if (join.isSuccess) navigate("/", { replace: true });
  }, [join.isSuccess, navigate]);

  return (
    <div className="flex h-full items-center justify-center bg-canvas p-4 text-fg">
      <div className="w-full max-w-sm space-y-4 rounded-ds-lg border border-line bg-surface p-6">
        <h1 className="text-lg font-semibold">Confirm your email</h1>
        {!linkToken ? (
          <p className="text-sm text-muted">This link has no token. Open the link from the email again, or ask for a new one after signing in.</p>
        ) : confirm.isSuccess ? (
          <div className="space-y-3">
            <p role="status" className="text-sm text-positive">{confirm.data.email} is confirmed.</p>
            {signedIn ? (
              <>
                <Button className="w-full" disabled={join.isPending} onClick={() => join.mutate()}>
                  Join the company that invited me
                </Button>
                <Refusal error={join.error} />
              </>
            ) : (
              <p className="text-sm text-muted">
                <Link to="/login" className="text-neutral hover:text-fg">Sign in</Link> to join the company that invited you.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted">Confirm this address to join the company that invited you.</p>
            <Button className="w-full" disabled={confirm.isPending} onClick={() => confirm.mutate(linkToken)}>
              Confirm my email
            </Button>
            <Refusal error={confirm.error} />
          </div>
        )}
      </div>
    </div>
  );
}
