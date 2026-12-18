// Pure function that generates an nbgitpuller URL
function generateRegularUrl(hubUrl, serverPath, urlPath, repoUrl, branch, targetPath) {

    // assume hubUrl is a valid URL
    var url = new URL(hubUrl);

    url.searchParams.set('repo', repoUrl);

    if (urlPath) {
        url.searchParams.set('urlpath', urlPath);
    }

    if (branch) {
        url.searchParams.set('branch', branch);
    }

    if (targetPath) {
        url.searchParams.set('targetPath', targetPath);
    }

    if (!url.pathname.endsWith('/')) {
        url.pathname += '/'
    }

    if (serverPath) {
        url.pathname += 'hub/user-redirect/'+serverPath+'/git-pull';
    } else {
        url.pathname += 'hub/user-redirect/git-pull';
    }

    return url.toString();
}

function generateCanvasUrl(hubUrl, urlPath, repoUrl, branch, targetPath) {
    // assume hubUrl is a valid URL
    var url = new URL(hubUrl);

    var nextUrlParams = new URLSearchParams();

    nextUrlParams.append('repo', repoUrl);

    if (urlPath) {
        nextUrlParams.append('urlpath', urlPath);
    }

    if (branch) {
        nextUrlParams.append('branch', branch);
    }

    if (targetPath) {
        nextUrlParams.append('targetPath', targetPath);
    }

    var nextUrl = '/hub/user-redirect/git-pull?' + nextUrlParams.toString();

    if (!url.pathname.endsWith('/')) {
        url.pathname += '/'
    }
    url.pathname += 'hub/lti/launch'
    url.searchParams.append('next', nextUrl);

    return url.toString();
}

function generateBinderUrl(hubUrl, userName, repoName, branch, urlPath,
    contentRepoUrl, contentRepoBranch, targetPath) {

    var url = new URL(hubUrl);

    var nextUrlParams = new URLSearchParams();

    nextUrlParams.append('repo', contentRepoUrl);

    if (urlPath) {
        nextUrlParams.append('urlpath', urlPath);
    }

    if (contentRepoBranch) {
        nextUrlParams.append('branch', contentRepoBranch);
    }

    if (targetPath) {
        nextUrlParams.append('targetPath', targetPath);
    }

    var nextUrl = 'git-pull?' + nextUrlParams.toString();

    var path = '/v2/gh/';
    url.pathname = path.concat(userName, "/", repoName, "/", branch);
    url.searchParams.append('urlpath', nextUrl);

    return url.toString();
}

var apps = {
    classic: {
        title: 'Classic Notebook',
        generateUrlPath: function (path) { return 'tree/' + path; },
    },
    retrolab: {
        title: 'RetroLab',
        generateUrlPath: function (path) { return 'retro/tree/' + path; },
    },
    jupyterlab: {
        title: 'JupyterLab',
        generateUrlPath: function (path) { return 'lab/tree/' + path; }
    },
    shiny: {
        title: 'Shiny',
        generateUrlPath: function (path) {
            // jupyter-shiny-proxy requires everything to end with a trailing slash
            if (!path.endsWith("/")) {
                path = path + "/";
            }
            return 'shiny/' + path;
        }
    },
    rstudio: {
        title: 'RStudio',
        generateUrlPath: function (path) { return 'rstudio/'; }
    },
    vscode: {
        title: 'VSCode',
        generateUrlPath: function (path) {
            var homeDir = document.getElementById('vscode-home').value.trim();
            var fullPath = homeDir + '/' + path;
            if (path.endsWith('/')) {
                // No file specified, open the repo folder
                return 'vscode/?folder=' + fullPath.replace(/\/+$/, '');
            }
            // File specified
            return 'vscode/?payload=[["openFile","vscode-remote://' + fullPath + '"]]\n';
        }
    }
}

function changeTab(div) {
    var hub = document.getElementById("hub");
    var hub_help_text = document.getElementById("hub-help-text");
    var env_repo = document.getElementById("repo");
    var env_repo_branch = document.getElementById("branch");
    var env_repo_help_text = document.getElementById("env-repo-help-text");
    var content_repo = document.getElementById("content-repo-group");
    var content_branch = document.getElementById("content-branch-group");
    var id = div.id;

    if (id.includes("binder")) {
        hub.placeholder = "https://mybinder.org";
        hub.value = "https://mybinder.org";
        hub_help_text.hidden = true;
        hub.labels[0].innerHTML = "BinderHub URL";
        env_repo.labels[0].innerHTML = "Git Environment Repository URL";
        env_repo_help_text.hidden = false;
        env_repo_branch.required = true;
        env_repo_branch.pattern = ".+";
        content_repo.hidden = false;
        content_branch.hidden = false;
    } else {
        hub.placeholder = "https://hub.example.com";
        hub_help_text.hidden = false;
        hub.labels[0].innerHTML = "JupyterHub URL";
        env_repo.labels[0].innerHTML = "Git Repository URL";
        env_repo_help_text.hidden = true;
        env_repo_branch.required = false;
        content_repo.hidden = true;
        content_branch.hidden = true;
    }
}

/**
 * Return name of directory git will clone given repo to.
 *
 * nbgitpuller needs to redirect users to *inside* the directory it
 * just cloned. We copy the logic git itself uses to determine that.
 * See https://github.com/git/git/blob/1c52ecf4ba0f4f7af72775695fee653f50737c71/builtin/clone.c#L276
 */
function generateCloneDirectoryName(gitCloneUrl) {
    var lastPart = gitCloneUrl.split('/').slice(-1)[0];
    return lastPart.split(':').slice(-1)[0].replace(/(\.git|\.bundle)?/, '');
}

/**
 * Return the effective clone directory to use in urlpath construction.
 *
 * If targetPath is provided (non-empty after trimming), use it as the directory
 * where the repo will be cloned. Otherwise, fall back to the default name
 * (typically derived from the repo URL).
 */
function getEffectiveCloneDirectory(targetPath, defaultName) {
    var trimmedPath = targetPath ? targetPath.trim() : '';
    return trimmedPath ? trimmedPath : defaultName;
}

function displayLink() {
    var form = document.getElementById('linkgenerator');

    form.classList.add('was-validated');
    if (form.checkValidity()) {
        var hubUrl = document.getElementById('hub').value;
        var repoUrl = document.getElementById('repo').value;
        var branch = document.getElementById('branch').value;
        var contentRepoUrl = document.getElementById('content-repo').value;
        var contentRepoBranch = document.getElementById('content-branch').value;
        var filePath = document.getElementById('filepath').value;
        var server = document.getElementById('server').value;
        var appName = form.querySelector('input[name="app"]:checked').value;
        var activeTab = document.querySelector(".nav-link.active").id;
        var targetPath = document.getElementById('targetPath').value;

        if (appName === 'custom') {
            var urlPath = document.getElementById('urlpath').value;
        } else {
            var repoName = generateCloneDirectoryName(repoUrl);
            var cloneDirectory = getEffectiveCloneDirectory(targetPath, repoName);
            var urlPath;
            if (activeTab === "tab-auth-binder") {
                var contentRepoName = new URL(contentRepoUrl).pathname.split('/').pop().replace(/\.git$/, '');
                var binderCloneDir = getEffectiveCloneDirectory(targetPath, contentRepoName);
                urlPath = apps[appName].generateUrlPath(binderCloneDir + '/' + filePath);
            } else {
                urlPath = apps[appName].generateUrlPath(cloneDirectory + '/' + filePath);
            }
        }

        if (activeTab === "tab-auth-default") {
            document.getElementById('default-link').value = generateRegularUrl(
                hubUrl, server, urlPath, repoUrl, branch, targetPath
            );
        } else if (activeTab === "tab-auth-canvas"){
            document.getElementById('canvas-link').value = generateCanvasUrl(
                hubUrl, urlPath, repoUrl, branch, targetPath
            );
        } else if (activeTab === "tab-auth-binder"){
            // FIXME: userName parsing using new URL(...) assumes a
            // HTTP based repoUrl. Does it make sense to create a
            // BinderHub link for SSH URLs? Then let's fix this parsing.
            var userName = new URL(repoUrl).pathname.split('/')[1];
            document.getElementById('binder-link').value = generateBinderUrl(
                hubUrl, userName, repoName, branch, urlPath, contentRepoUrl, contentRepoBranch, targetPath
            );
        }
    }
}
function populateFromQueryString() {
    // preseed values if specified in the url
    var params = new URLSearchParams(window.location.search);
    // Parameters are read from query string, and <input> fields are set to them
    var allowedParams = ['hub', 'repo', 'content-repo', 'branch', 'app', 'urlpath', 'vscode-home'];
    if (params.has("urlpath")) {
        // setting urlpath implies a custom app
        document.getElementById('app-custom').checked = true;
    }
    for (var i = 0; i < allowedParams.length; i++) {
        var param = allowedParams[i];
        if (params.has(param)) {
            if ((param === 'app') && !params.has("urlpath")) {
                radioId = 'app-' + params.get(param).toLowerCase();
                document.getElementById(radioId).checked = true;
            } else {
                document.getElementById(param).value = params.get(param);
            }
        }
    }
}

/**
 * Main loop of the program.
 *
 * Called whenever any state changes (input received, page loaded, etc).
 * Should turn on / off elements based only on current state, and display the link
 *
 * Sort of react-ish.
 */
function render() {
    var form = document.getElementById('linkgenerator');
    var appName = form.querySelector('input[name="app"]:checked').value;

    if (appName == 'custom') {
        document.getElementById('urlpath').disabled = false;
        document.getElementById('filepath').disabled = true;
    } else {
        document.getElementById('urlpath').disabled = true;

        var app = apps[appName];
        if (!app.generateUrlPath) {
            document.getElementById('filepath').disabled = true;
        } else {
            document.getElementById('filepath').disabled = false;
        }
    }

    // Toggle the home directory field that only applies to VSCode
    var isVscode = (appName === 'vscode');
    document.getElementById('vscode-home-container').hidden = !isVscode;
    document.getElementById('vscode-home').required = isVscode;
    displayLink();
}

/**
 * Entry point
 */
function linkMain() {
    // Hook up any changes in form elements to call render()
    document.querySelectorAll('#linkgenerator input[type="radio"]').forEach(
        function (element) {
            element.addEventListener('change', render);
        }
    )
    document.querySelectorAll('#linkgenerator input[type="text"], #linkgenerator input[type="url"]').forEach(
        function (element) {
            element.addEventListener('input', render);
        }
    )

    populateFromQueryString();

    // Activate tabs based on search parameters
    var params = new URL(window.location).searchParams;
    switch(params.get("tab")) {
      case "binder":
        $("#tab-auth-binder").click();
        break;
      case "canvas":
        $("#tab-auth-canvas").click();
        break;
    }

    // Do an initial render, to make sure our disabled / enabled properties are correctly set
    render();
}

function copyLink(elementId) {
  var copyText = document.getElementById(elementId);
  copyText.select();
  copyText.setSelectionRange(0, copyText.value.length);
  navigator.clipboard.writeText(copyText.value);
}
