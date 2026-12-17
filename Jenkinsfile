pipeline {
    agent any
    tools {
        nodejs "nodejs24"
    }
    environment {
        GIT_USER_NAME = 'ramdan.kurniawan'
        GIT_USER_EMAIL = 'ramdan.kurniawan@tritronik.com'
        GITEA_URL = 'https://gitops.tritronik.com'
        GITEA_REPO = 'tritronik-cakra/customer-profile-mediation-web'
        REGISTRY = 'hub.tritronik.com'
        REGISTRY_CREDENTIAL_ID = 'dockerhub_bedev'
        IMAGE_NAME = 'customer-profile-mediation-web'
        SONAR_PROJECT_KEY = 'customer-profile-mediation-web'
        SONARQUBE_ENV = 'sonar-qa'
        PATH = "${tool 'SonarScanner'}/bin:${env.PATH}"
    }

    stages {
        stage('Initialize') {
            steps {
                script {
                    if (env.BRANCH_NAME == 'main') {
                        properties([parameters([])])
                    } else {
                        properties([
                            parameters([
                                booleanParam(
                                    name: 'NON_BLOCKING_UNIT_TESTS',
                                    defaultValue: false,
                                    description: '[Unit Test] Jika true, kegagalan Test and Coverage tidak menghentikan pipeline (build ditandai UNSTABLE).'
                                ),
                                string(
                                    name: 'VITEST_TEST_TIMEOUT',
                                    defaultValue: '30000',
                                    description: '[Unit Test] Timeout per test Vitest (ms) saat pipeline berjalan.'
                                ),
                                string(
                                    name: 'VITEST_MAX_WORKERS',
                                    defaultValue: '',
                                    description: '[Unit Test] Override jumlah worker paralel Vitest saat pipeline berjalan (kosongkan untuk mengikuti default vite.config.ts).'
                                ),
                                booleanParam(
                                    name: 'NON_BLOCKING_SONARQUBE',
                                    defaultValue: false,
                                    description: '[SonarQube] Jika true, kegagalan SonarQube Quality Gate tidak menghentikan pipeline (build ditandai UNSTABLE).'
                                ),
                                booleanParam(
                                    name: 'PUSH_DOCKER_IMAGE',
                                    defaultValue: false,
                                    description: '[Docker] Khusus branch feat/* atau fix/*: jika true, build dan push Docker image snapshot on-demand.'
                                ),
                                booleanParam(
                                    name: 'BUILD_STAGING_MSW_IMAGE',
                                    defaultValue: false,
                                    description: '[Staging MSW] Khusus branch non-main: jika true, build mode staging dan push Docker image target staging dengan tag -msw-staging.'
                                )
                            ])
                        ])
                    }

                    env.COMMIT_MESSAGE = sh(
                        script: 'git log -1 --pretty=%B',
                        returnStdout: true
                    ).trim()

                    if (env.COMMIT_MESSAGE.contains('[skip ci]')) {
                        currentBuild.result = 'NOT_BUILT'
                        error('Skipping CI because commit message contains [skip ci]')
                    }
                }
            }
        }

        stage('Validate CI Targets') {
            steps {
                sh 'node scripts/validate-ci-targets.mjs'
            }
        }

        stage('Install Dependencies') {
            when {
                anyOf {
                    changeRequest target: 'main'
                    branch 'main'
                    branch 'rc/*'
                    branch 'develop'
                    branch 'fix/*'
                    branch 'feat/*'
                }
            }
            environment {
                GITEA_TOKEN = credentials('gitea-token-ramdan')
            }
            steps {
                sh 'corepack enable'
                sh 'corepack prepare pnpm@12.9.1 --activate'
                sh 'node scripts/validate-toolchain.mjs'
                sh '''
                    set -eu
                    NPM_AUTH_FILE="$(mktemp)"
                    trap 'rm -f "$NPM_AUTH_FILE"' EXIT
                    printf '//gitops.tritronik.com/api/packages/ui/npm/:_authToken=%s\n' "$GITEA_TOKEN" > "$NPM_AUTH_FILE"
                    NPM_CONFIG_USERCONFIG="$NPM_AUTH_FILE" pnpm install --frozen-lockfile
                '''
            }
        }

        stage('Lint') {
            when {
                anyOf {
                    changeRequest target: 'main'
                    branch 'main'
                    branch 'rc/*'
                    branch 'develop'
                    branch 'fix/*'
                    branch 'feat/*'
                }
            }
            steps {
                sh 'pnpm run lint'
            }
        }

        stage('Type Check') {
            when {
                anyOf {
                    changeRequest target: 'main'
                    branch 'main'
                    branch 'rc/*'
                    branch 'develop'
                    branch 'fix/*'
                    branch 'feat/*'
                }
            }
            steps {
                sh 'pnpm run type-check'
            }
        }

        stage('Test and Coverage') {
            when {
                anyOf {
                    changeRequest target: 'main'
                    branch 'main'
                    branch 'rc/*'
                    branch 'develop'
                    branch 'fix/*'
                    branch 'feat/*'
                }
            }
            steps {
                script {
                    def maxWorkers = params.VITEST_MAX_WORKERS?.trim() ?: ''
                    def testTimeout = params.VITEST_TEST_TIMEOUT?.trim() ?: '30000'
                    if ((maxWorkers && !(maxWorkers ==~ /^[1-9]\d*$/)) || !(testTimeout ==~ /^[1-9]\d*$/)) {
                        error("Invalid Vitest parameters: VITEST_MAX_WORKERS='${maxWorkers}', VITEST_TEST_TIMEOUT='${testTimeout}'. Expected positive integers (or empty VITEST_MAX_WORKERS).")
                    }
                    def maxWorkersFlag = maxWorkers ? " --maxWorkers=${maxWorkers}" : ''
                    runQualityStep(params.NON_BLOCKING_UNIT_TESTS == true) {
                        sh "pnpm run test:coverage${maxWorkersFlag} --testTimeout=${testTimeout}"
                    }
                }
            }
        }

        stage('Build Application') {
            when {
                anyOf {
                    changeRequest target: 'main'
                    branch 'main'
                    branch 'rc/*'
                    branch 'develop'
                    branch 'fix/*'
                    branch 'feat/*'
                }
            }
            steps {
                script {
                    if (env.BRANCH_NAME != 'main' && params.BUILD_STAGING_MSW_IMAGE == true) {
                        sh 'pnpm run build:staging'
                    } else {
                        sh 'pnpm run build'
                    }
                }
            }
        }

        stage('SonarQube Quality Gate') {
            when {
                anyOf {
                    branch 'main'
                    branch 'rc/*'
                    branch 'develop'
                }
            }
            steps {
                script {
                    runQualityStep(params.NON_BLOCKING_SONARQUBE == true) {
                        withSonarQubeEnv("${SONARQUBE_ENV}") {
                            sh '''
                                sonar-scanner \
                                    -Dsonar.projectKey="$SONAR_PROJECT_KEY" \
                                    -Dsonar.projectName="$SONAR_PROJECT_KEY" \
                                    -Dsonar.sources=src \
                                    -Dsonar.exclusions='**/node_modules/**,**/dist/**,**/coverage/**,**/*.test.ts,**/*.test.tsx,**/*.spec.ts,**/*.spec.tsx,src/assets/**,src/test/**,src/index.html,src/**/*.d.ts,src/**/*.types.ts,src/**/types.ts,src/**/*.mock.ts,src/**/*.mock.tsx,src/components/ui/**,src/config/**,src/routes/**,src/**/locales/**,src/**/index.ts' \
                                    -Dsonar.tests=src \
                                    -Dsonar.test.inclusions='**/*.test.ts,**/*.test.tsx,**/*.spec.ts,**/*.spec.tsx' \
                                    -Dsonar.javascript.lcov.reportPaths=coverage/lcov.info \
                                    -Dsonar.typescript.tsconfigPath=tsconfig.app.json \
                                    -Dsonar.qualitygate.wait=true \
                                    -Dsonar.qualitygate.timeout=600
                            '''
                        }
                    }
                }
            }
        }

        stage('Semantic Release and Prepare Docker Tag (main)') {
            when {
                allOf {
                    branch 'main'
                    expression { return currentBuild.result != 'UNSTABLE' }
                }
            }
            environment {
                GITEA_TOKEN = credentials('gitea-token-ramdan')
            }
            steps {
                script {
                    runSemanticRelease()

                    if (env.NEW_VERSION) {
                        env.FULL_IMAGE = "${REGISTRY}/${IMAGE_NAME}:${env.NEW_VERSION}"
                        env.SKIP_DOCKER = 'false'
                    } else {
                        env.SKIP_DOCKER = 'true'
                    }
                }
            }
        }

        stage('Semantic Release and Prepare Docker Tag (rc/*)') {
            when {
                allOf {
                    branch 'rc/*'
                    expression { return params.BUILD_STAGING_MSW_IMAGE != true }
                    expression { return currentBuild.result != 'UNSTABLE' }
                }
            }
            environment {
                GITEA_TOKEN = credentials('gitea-token-ramdan')
            }
            steps {
                script {
                    runSemanticRelease()

                    if (env.NEW_VERSION) {
                        env.FULL_IMAGE = "${REGISTRY}/${IMAGE_NAME}:${env.NEW_VERSION}"
                        env.DOCKER_TARGET = 'production'
                        env.SKIP_DOCKER = 'false'
                    } else {
                        env.SKIP_DOCKER = 'true'
                    }
                }
            }
        }

        stage('Prepare Docker Tag (develop)') {
            when {
                allOf {
                    branch 'develop'
                    expression { return params.BUILD_STAGING_MSW_IMAGE != true }
                    expression { return currentBuild.result != 'UNSTABLE' }
                }
            }
            steps {
                script {
                    env.FULL_IMAGE = "${REGISTRY}/${IMAGE_NAME}:${env.BUILD_NUMBER}-SNAPSHOT"
                    env.DOCKER_TARGET = 'production'
                    env.SKIP_DOCKER = 'false'
                }
            }
        }

        stage('Prepare Docker Tag (feat/fix on-demand)') {
            when {
                allOf {
                    anyOf {
                        branch 'fix/*'
                        branch 'feat/*'
                    }
                    expression { return params.PUSH_DOCKER_IMAGE == true }
                    expression { return params.BUILD_STAGING_MSW_IMAGE != true }
                    expression { return currentBuild.result != 'UNSTABLE' }
                }
            }
            steps {
                script {
                    def branchSlug = env.BRANCH_NAME
                        .toLowerCase()
                        .replaceAll(/[^a-z0-9._-]+/, '-')
                        .replaceAll(/^[-.]+|[-.]+$/, '')
                        .take(80)
                    def shortSha = sh(
                        script: 'git rev-parse --short=7 HEAD',
                        returnStdout: true
                    ).trim()
                    env.FULL_IMAGE = "${REGISTRY}/${IMAGE_NAME}:${branchSlug}-${shortSha}-SNAPSHOT"
                    env.DOCKER_TARGET = 'production'
                    env.SKIP_DOCKER = 'false'
                }
            }
        }

        stage('Prepare Docker Tag (non-main MSW staging)') {
            when {
                allOf {
                    anyOf {
                        branch 'rc/*'
                        branch 'develop'
                        branch 'fix/*'
                        branch 'feat/*'
                    }
                    expression { return params.BUILD_STAGING_MSW_IMAGE == true }
                    expression { return currentBuild.result != 'UNSTABLE' }
                }
            }
            steps {
                script {
                    def branchSlug = env.BRANCH_NAME
                        .toLowerCase()
                        .replaceAll(/[^a-z0-9._-]+/, '-')
                        .replaceAll(/^[-.]+|[-.]+$/, '')
                        .take(80)
                    def shortSha = sh(
                        script: 'git rev-parse --short=7 HEAD',
                        returnStdout: true
                    ).trim()
                    env.FULL_IMAGE = "${REGISTRY}/${IMAGE_NAME}:${branchSlug}-${shortSha}-msw-staging-SNAPSHOT"
                    env.DOCKER_TARGET = 'staging'
                    env.SKIP_DOCKER = 'false'
                }
            }
        }

        stage('Build and Push Docker Image') {
            when {
                allOf {
                    anyOf {
                        branch 'main'
                        branch 'rc/*'
                        branch 'develop'
                        branch 'fix/*'
                        branch 'feat/*'
                    }
                    expression { return currentBuild.result != 'UNSTABLE' }
                    expression { return env.FULL_IMAGE?.trim() && env.SKIP_DOCKER != 'true' }
                    expression { return fileExists('Dockerfile') }
                }
            }
            steps {
                script {
                    def dockerTarget = env.DOCKER_TARGET?.trim() ?: 'production'
                    docker.withRegistry("https://${REGISTRY}", "${REGISTRY_CREDENTIAL_ID}") {
                        docker.build("${env.FULL_IMAGE}", "--target ${dockerTarget} .").push()
                    }
                }
            }
        }

        stage('Cleanup Local Docker Image') {
            when {
                expression { env.FULL_IMAGE && env.FULL_IMAGE.trim() }
                expression { return fileExists('Dockerfile') }
            }
            steps {
                script {
                    echo "Removing local Docker image: ${env.FULL_IMAGE}"
                    sh "docker rmi ${env.FULL_IMAGE} || true"
                }
            }
        }
    }

    post {
        success {
            echo "Pipeline complete for ${env.BRANCH_NAME}"
        }
        unstable {
            echo "Pipeline completed as UNSTABLE for ${env.BRANCH_NAME}"
        }
        failure {
            echo "Pipeline failed for ${env.BRANCH_NAME}"
        }
    }
}

def runQualityStep(boolean nonBlocking, Closure body) {
    if (nonBlocking && env.BRANCH_NAME != 'main') {
        catchError(buildResult: 'UNSTABLE', stageResult: 'FAILURE') {
            body()
        }
    } else {
        body()
    }
}

def runSemanticRelease() {
    sh '''
        set -eu
        git remote set-url origin "$GITEA_URL/$GITEA_REPO.git"
        git config user.name "$GIT_USER_NAME"
        git config user.email "$GIT_USER_EMAIL"
        chmod +x scripts/ci/gitea-askpass.sh
    '''

    def previous = sh(
        script: 'git describe --tags --abbrev=0 || echo ""',
        returnStdout: true
    ).trim()

    echo "Previous version: ${previous ?: 'none'}"

    withEnv([
        "GIT_ASKPASS=${pwd()}/scripts/ci/gitea-askpass.sh",
        'GIT_TERMINAL_PROMPT=0'
    ]) {
        sh 'pnpm run release'
        sh 'git fetch --tags --force --prune --prune-tags origin'
    }

    def newVersion = sh(
        script: 'git describe --tags --abbrev=0 || echo ""',
        returnStdout: true
    ).trim()

    if (!newVersion || newVersion == previous) {
        echo 'No new release detected.'
        env.NEW_VERSION = ''
    } else {
        echo "New release: ${newVersion}"
        env.NEW_VERSION = newVersion
    }
}
