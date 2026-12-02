#!/usr/bin/env bash
# Read-only pre-deploy check (IMP-801), run by Kirtan before a deploy:
#   scripts/predeploy_check.sh staging [commit sha]      (default: HEAD)
#   scripts/predeploy_check.sh production <release tag>  (for example v1.0.0)
# Needs the AWS CLI signed in to the team account and gh signed in to the repository. It reads
# names and metadata only: no SSM value is ever requested, and nothing is created or changed.
# Prints PASS, FAIL or INFO per line; exits 1 if any line is FAIL.
set -uo pipefail

env="${1:-}"
case "$env" in
  staging | production) ;;
  *) echo "usage: $0 staging [commit sha] | production <release tag>" >&2; exit 2 ;;
esac
ENV="${env^^}"
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
template="$root/infra/aws/services/api.$env.json.tmpl"
failed=0

pass() { echo "PASS $*"; }
fail() { echo "FAIL $*"; failed=1; }
info() { echo "INFO $*"; }

if [ "$env" = production ]; then
  tag="${2:-}"
  [ -n "$tag" ] || { echo "production needs the release tag" >&2; exit 2; }
  if sha="$(git -C "$root" rev-parse --verify --quiet "refs/tags/$tag^{commit}")" \
    && git -C "$root" merge-base --is-ancestor "$sha" origin/main; then
    pass "release tag $tag is $sha, on origin/main"
  else
    fail "release tag $tag missing locally or not on origin/main (git fetch --tags first)"
    sha="${sha:-none}"
  fi
else
  sha="${2:-$(git -C "$root" rev-parse HEAD)}"
fi

for t in api web; do
  if [ -f "$root/infra/aws/services/$t.$env.json.tmpl" ]; then pass "template $t.$env.json.tmpl"; else fail "template $t.$env.json.tmpl missing"; fi
done

# Repository variables: names from gh, values only for the non-secret ones used below.
vars="$(gh variable list --json name --jq '.[].name')" || { fail "gh variable list (is gh signed in?)"; vars=""; }
has_var() { grep -qx "$1" <<<"$vars"; }
var() { has_var "$1" && gh variable get "$1"; }
for name in AWS_REGION AWS_ACCOUNT_ID AWS_DEPLOY_ROLE_ARN ECR_API_REPO ECR_WEB_REPO \
  ECS_EXECUTION_ROLE_ARN ECS_INFRASTRUCTURE_ROLE_ARN AWS_SUBNET_IDS API_TASKS_SECURITY_GROUP \
  "${ENV}_API_SERVICE_ARN" "${ENV}_WEB_SERVICE_ARN" "${ENV}_API_URL" "${ENV}_WEB_ORIGIN" \
  "${ENV}_SUPABASE_URL" "${ENV}_SUPABASE_ANON_KEY"; do
  if has_var "$name"; then pass "variable $name"; else fail "variable $name not set"; fi
done
for name in "${ENV}_GEMINI_FALLBACK_MODEL_ID" "${ENV}_GROQ_MODEL_ID"; do
  if has_var "$name"; then pass "variable $name"; else info "variable $name not set (optional, that provider step is off)"; fi
done

# Resolve the optional frontend switch exactly as the deploy workflow does (IMD-225).
web_app_dir="$(var "${ENV}_WEB_APP_DIR")"
web_app_dir="${web_app_dir:-apps/web}"
info "web app dir: $web_app_dir"
if [ "$web_app_dir" = apps/demo-web ]; then
  if [ "$(git -C "$root" cat-file -t "$sha:$web_app_dir" 2>/dev/null)" = tree ]; then
    pass "web app directory $web_app_dir on $sha"
  else
    fail "web app directory $web_app_dir missing on $sha"
  fi
  if [ "$(git -C "$root" cat-file -t "$sha:$web_app_dir/Dockerfile" 2>/dev/null)" = blob ]; then
    pass "web Dockerfile $web_app_dir/Dockerfile on $sha"
  else
    fail "web Dockerfile $web_app_dir/Dockerfile missing on $sha"
  fi
fi

# Any-city state, as the deploy workflow resolves it (staging defaults to ON, IMD-220).
features="$(var "${ENV}_FEATURES_DISABLED")"
[ "$env" = staging ] && features="${features:-!any_city_mode}"
if grep -qE '(^|,)[[:space:]]*!any_city_mode[[:space:]]*(,|$)' <<<"$features" \
  && ! grep -qE '(^|,)[[:space:]]*any_city_mode[[:space:]]*(,|$)' <<<"$features"; then
  info "any_city_mode ON"
  ua="$(var "${ENV}_WIKI_USER_AGENT")"
  if [ -n "$ua" ] && [ "${ua:0:1}" != "<" ]; then pass "variable ${ENV}_WIKI_USER_AGENT"; else fail "variable ${ENV}_WIKI_USER_AGENT empty or a placeholder (the API refuses to start)"; fi
else
  info "any_city_mode OFF"
fi

# SSM parameters the template references: metadata only (describe-parameters returns no values).
groq_model="$(var "${ENV}_GROQ_MODEL_ID")"
while read -r param; do
  if [ "${param##*/}" = GROQ_API_KEY ] && [ -z "$groq_model" ]; then
    info "ssm $param not needed (Groq off; the deploy drops this reference)"
    continue
  fi
  found="$(aws ssm describe-parameters --parameter-filters "Key=Name,Values=$param" \
    --query 'length(Parameters)' --output text 2>/dev/null)"
  if [ "$found" = 1 ]; then pass "ssm $param"; else fail "ssm $param missing"; fi
done < <(grep -oE "parameter/group12/$env/[A-Z0-9_]+" "$template" | sed 's|^parameter||' | sort -u)

# One Alembic head, 0010.
heads="$(grep -lE '^revision: str = "0010"' "$root"/apps/api/migrations/versions/*.py | wc -l)"
latest="$(find "$root/apps/api/migrations/versions" -name '0*.py' -printf '%f\n' | sort | tail -1)"
if [ "$heads" = 1 ] && [ "${latest%%_*}" = 0010 ]; then pass "migration head 0010"; else fail "migration head is ${latest%%_*}, expected 0010"; fi

# Image tag: production should ship the commit staging already built and tested.
for repo_var in ECR_API_REPO ECR_WEB_REPO; do
  repo="$(var "$repo_var")"
  [ -n "$repo" ] || { fail "image $repo_var unknown"; continue; }
  if aws ecr describe-images --repository-name "$repo" --image-ids "imageTag=$sha" >/dev/null 2>&1; then
    pass "image $repo:$sha"
  elif [ "$env" = staging ]; then
    info "image $repo:$sha not pushed yet (the staging deploy builds it)"
  else
    fail "image $repo:$sha missing"
  fi
done

exit "$failed"
