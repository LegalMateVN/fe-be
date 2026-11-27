<#-- Shown when a Google account's email already has a LegalMateVN account
     (keycloak-auth.md, "Đăng nhập bằng Google"). Unlike base: no "Review
     profile" button (this realm never makes a second account for the same
     email), and a way back to LegalMateVN instead of linking. The next page
     asks for the account's password. -->
<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=false; section>
    <#if section = "header">
        ${msg("confirmLinkIdpTitle")}
    <#elseif section = "form">
        <div id="legalmate-link">
            <p class="instruction">${msg("legalmateLinkIntro", (brokerContext.email)!'', idpDisplayName)}</p>
            <p class="instruction">${msg("legalmateLinkPasswordNext", idpDisplayName)}</p>
            <form id="kc-register-form" action="${url.loginAction}" method="post">
                <div class="${properties.kcFormGroupClass!}">
                    <button type="submit" class="${properties.kcButtonClass!} ${properties.kcButtonPrimaryClass!} ${properties.kcButtonBlockClass!} ${properties.kcButtonLargeClass!}" name="submitAction" id="linkAccount" value="linkAccount">${msg("confirmLinkIdpContinue", idpDisplayName)}</button>
                </div>
            </form>
            <#if (client.baseUrl)?has_content>
                <p class="legalmate-secondary"><a id="legalmate-cancel" href="${client.baseUrl}">${msg("legalmateLinkCancel")}</a></p>
            </#if>
        </div>
    </#if>
</@layout.registrationLayout>
