<#-- Same as base/login/info.ftl, plus:
     - once the verification is done (pageRedirectUri = LegalMateVN's sign-in
       page with ?verified=1) the page takes the reader there by itself. The
       confirm step before it (actionUri) still needs the click — that click
       is what stops a mail scanner opening the link from verifying on its own;
     - a page without its own header says "Email verification" instead of
       repeating the message as a title. -->
<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=false; section>
    <#if section = "header">
        <#if messageHeader??>
            ${kcSanitize(msg("${messageHeader}"))?no_esc}
        <#else>
            ${msg("emailVerifyTitle")}
        </#if>
    <#elseif section = "form">
    <div id="kc-info-message">
        <p class="instruction">${message.summary}<#if requiredActions??><#list requiredActions>: <b><#items as reqActionItem>${kcSanitize(msg("requiredAction.${reqActionItem}"))?no_esc}<#sep>, </#items></b></#list><#else></#if></p>
        <#if skipLink??>
        <#else>
            <#if pageRedirectUri?has_content>
                <p class="instruction">${msg("redirectingToApplication")}</p>
                <p><a id="legalmate-back" href="${pageRedirectUri}">${kcSanitize(msg("backToApplication"))?no_esc}</a></p>
                <script>
                    setTimeout(function () {
                        window.location.replace(document.getElementById("legalmate-back").href);
                    }, 2000);
                </script>
            <#elseif actionUri?has_content>
                <p><a href="${actionUri}">${kcSanitize(msg("proceedWithAction"))?no_esc}</a></p>
            <#elseif (client.baseUrl)?has_content>
                <p><a href="${client.baseUrl}">${kcSanitize(msg("backToApplication"))?no_esc}</a></p>
            </#if>
        </#if>
    </div>
    </#if>
</@layout.registrationLayout>
