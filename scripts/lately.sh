#!/usr/bin/env bash
# Rewrite the "stack" and "lately" blocks in README.md from GitHub activity.
set -euo pipefail

list=$(gh api 'users/Zxce3/repos?sort=pushed&type=owner&per_page=30' \
  --jq '[.[] | select((.fork or .private or .archived or .name == "Zxce3") | not)][:10][]
        | "- [\(.name)](\(.html_url))\(if (.description // "") == "" then "" else " - \(.description)" end) · \(.pushed_at | fromdateiso8601 | strftime("%d %b"))"')
[ -n "$list" ]

# Languages of public repos pushed in the last year. Each repo counts once, split by its mix.
stack=$(gh api graphql -f query='{user(login:"Zxce3"){repositories(first:100,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false,orderBy:{field:PUSHED_AT,direction:DESC}){nodes{pushedAt languages(first:20){edges{size node{name}}}}}}}' \
  --jq '[.data.user.repositories.nodes[]
         | select((.pushedAt | fromdateiso8601) > now - 31536000)
         | [.languages.edges[] | select(.node.name | IN("HTML", "CSS", "SCSS") | not)]
         | (map(.size) | add) as $total
         | .[] | {name: .node.name, share: (.size / $total)}]
        | group_by(.name) | map({name: .[0].name, score: (map(.share) | add)})
        | sort_by(-.score)[:8] | map(.name) | join(", ")')
[ -n "$stack" ]

# replace <name> <text>: swap what sits between the <name> markers in README.md
replace() {
  NEW="$2" awk -v start="<!-- $1:start -->" -v end="<!-- $1:end -->" '
    index($0, start) { print; print ENVIRON["NEW"]; skip = 1; next }
    index($0, end)   { skip = 0 }
    !skip
  ' README.md > README.tmp
  mv README.tmp README.md
}

replace stack "$stack"
replace lately "$list"
