<#-- Same as base/login/info.ftl, plus:
     - once the verification is done (pageRedirectUri = LegalMateVN's sign-in
       page with ?verified=1) the page takes the reader there by itself. The
       confirm step before it (actionUri) still needs the click — that click
       is what stops a mail scanner opening the link from verifying on its own;
     - an account signed up in the mobile app (&app=1 on pageRedirectUri,
       backend sign-in-page.ts) is not taken on to the web: on Android and
       iOS the page offers a button that opens the app on that sign-in page
       (legalmate://, which the app takes since step 10; on Android the web
       page instead when the app isn't installed), elsewhere it says to go
       back to the app. A button, not a redirect: browsers open an app only
       from a tap (keycloak-auth.md, "Xác nhận email từ app");
     - a page without its own header says "Email verification" instead of
       repeating the message as a title;
     - the accountant's set-password mail (npm run accountant:create) goes
       through here too: before the form (requiredActions has
       UPDATE_PASSWORD) and after it (pageRedirectUri has passwordSet=1),
       its own words replace the email-verification ones. -->
<#import "template.ftl" as layout>
<#assign settingPassword = (requiredActions?? && requiredActions?seq_contains("UPDATE_PASSWORD"))>
<#assign passwordSet = (pageRedirectUri!"")?contains("passwordSet=1")>
<@layout.registrationLayout displayMessage=false; section>
    <#if section = "header">
        <#if settingPassword || passwordSet>
            ${msg("legalmateSetPasswordTitle")}
        <#elseif messageHeader??>
            ${kcSanitize(msg("${messageHeader}"))?no_esc}
        <#else>
            ${msg("emailVerifyTitle")}
        </#if>
    <#elseif section = "form">
    <div id="kc-info-message">
        <#if passwordSet>
        <p class="instruction">${msg("legalmatePasswordSetMessage")}</p>
        <#elseif settingPassword>
        <p class="instruction">${msg("legalmateSetPasswordIntro")}</p>
        <#else>
        <p class="instruction">${message.summary}<#if requiredActions??><#list requiredActions>: <b><#items as reqActionItem>${kcSanitize(msg("requiredAction.${reqActionItem}"))?no_esc}<#sep>, </#items></b></#list><#else></#if></p>
        </#if>
        <#if skipLink??>
        <#else>
            <#if pageRedirectUri?has_content && pageRedirectUri?contains("app=1")>
                <p id="legalmate-app-hint" class="instruction">${msg("legalmateBackToApp")}</p>
                <p id="legalmate-open-app" hidden><a href="${pageRedirectUri}">${msg("legalmateOpenApp")}</a></p>
                <script>
                    (function () {
                        var android = /Android/i.test(navigator.userAgent);
                        // iPadOS says "Macintosh"; a touch screen tells it apart.
                        var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
                            (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
                        if (!android && !ios) return;
                        var link = document.querySelector("#legalmate-open-app a");
                        var page = new URL(link.href);
                        // legalmate://login?verified=1 (or lawyer/login). On
                        // Android as an intent, so a phone without the app opens
                        // the web page. iOS has no such fallback, and a timer
                        // standing in for one would cut short Safari's own "Open
                        // in LegalMateVN?" question; the account was made in the
                        // app, so the app is there.
                        var app = page.pathname.replace(/^\/+/, "") + page.search;
                        link.href = android
                            ? "intent://" + app + "#Intent;scheme=legalmate;package=vn.legalmate.legalmate;" +
                              "S.browser_fallback_url=" + encodeURIComponent(page.href) + ";end"
                            : "legalmate://" + app;
                        document.getElementById("legalmate-app-hint").hidden = true;
                        document.getElementById("legalmate-open-app").hidden = false;
                    })();
                </script>
            <#elseif pageRedirectUri?has_content>
                <p class="instruction">${msg("redirectingToApplication")}</p>
                <p><a id="legalmate-back" href="${pageRedirectUri}">${kcSanitize(msg("backToApplication"))?no_esc}</a></p>
                <script>
                    setTimeout(function () {
                        window.location.replace(document.getElementById("legalmate-back").href);
                    }, 2000);
                </script>
            <#elseif actionUri?has_content>
                <p><a href="${actionUri}">${kcSanitize(msg(settingPassword?then("legalmateSetPasswordProceed", "proceedWithAction")))?no_esc}</a></p>
            <#elseif (client.baseUrl)?has_content>
                <p><a href="${client.baseUrl}">${kcSanitize(msg("backToApplication"))?no_esc}</a></p>
            </#if>
        </#if>
    </div>
    </#if>
</@layout.registrationLayout>
