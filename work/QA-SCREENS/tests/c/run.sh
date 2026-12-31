# bash work/QA-SCREENS/tests/c/run.sh <project> <file> [more]: with the throwaway shop, at most 170 seconds
export TK_SHOP=${TK_SHOP:-C:/Users/suhas/AppData/Local/Temp/tk-other-shop-Kp8Xm6}
[ -n "$MADE" ] && export TK_SITE=$TK_SHOP/uat/A
P=$1; shift
timeout 170 npx playwright test -c work/QA-SCREENS/tests/c/playwright.config.mjs --project=$P "$@" 2>&1 | grep -v "^$"
