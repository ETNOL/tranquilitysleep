#!/bin/sh
# Guard for the practice's existing email. Run before onboarding the sending
# subdomain and again after, and diff the output.
#
# The apex carries the practice's Microsoft 365 mail. Onboarding a domain to
# Email Sending writes `_dmarc.<that domain>` with `v=DMARC1; p=reject;`, so the
# whole plan rests on onboarding send.tranquilitysleep.com and NOT the apex.
# These are the four apex facts that must not change.
set -e
D=${1:-tranquilitysleep.com}

echo "# apex MX          — must stay Microsoft 365; Cloudflare route*.mx means"
echo "#                    Email Routing was enabled and inbound mail is broken"
dig +short MX "$D" | sort
echo
echo "# apex SPF         — must stay include:spf.protection.outlook.com -all"
dig +short TXT "$D" | grep -i spf1 || echo "(none)"
echo
echo "# apex DMARC       — must stay empty. A p=reject here breaks forwarded"
echo "#                    staff mail and every third-party @$D sender"
dig +short TXT "_dmarc.$D" || true
[ -z "$(dig +short TXT "_dmarc.$D")" ] && echo "(none)"
echo
echo "# apex DKIM        — none published today, which is why a p=reject DMARC"
echo "#                    at the apex would be unsurvivable"
for s in selector1 selector2; do
  printf '%s: %s\n' "$s" "$(dig +short CNAME "$s._domainkey.$D" || echo '(none)')"
done
echo
echo "# sending subdomain — where onboarding is supposed to put everything"
for n in "cf-bounce.send.$D" "_dmarc.send.$D"; do
  printf '%s MX  %s\n' "$n" "$(dig +short MX "$n")"
  printf '%s TXT %s\n' "$n" "$(dig +short TXT "$n")"
done
