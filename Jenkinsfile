// TẠM THỜI CHUYỂN LUỒNG DEPLOY SANG SERVER DC (.246) — ĐÃ COMMENT LUỒNG PUSH SERVER DEV (Docker Hub + GitOps/ArgoCD).
// Repo: https://git.dnt.group/dev/manage-wifi/source-code/front-end.git
// Yêu cầu Jenkins Credential: 'dc-vm-ssh-wifi' (Username with password cho user 'amz' trên các VM DC)
pipeline {
    agent any

    environment {
        DOCKER_IMAGE    = 'kiakitakk/manage-wifi-frontend'
        IMAGE_TAG       = 'sit'
        DEPLOYMENT_NAME = 'manage-wifi-frontend'
        NAMESPACE       = 'manage-wifi'
        DOCKER_CLIENT_TIMEOUT = '300'

        // Cấu hình Deploy DC (.246 -> VM dc-lb-01)
        DC_JUMP_HOST    = '192.168.1.246'
        DC_JUMP_PORT    = '5505'
        DC_JUMP_USER    = 'amz'
        DC_LB_HOST      = '192.168.130.10'
        DC_PUBLIC_URL   = 'https://wifi-haiphong-uat.duckdns.org'

        // DR standby sync
        DR_JUMP_HOST    = '118.70.117.152'
        DR_JUMP_PORT    = '5502'
        DR_JUMP_USER    = 'wifidr'
        DR_LB_HOST      = '192.168.231.10'

        /* --- Tạm comment cấu hình GitOps server Dev ---
        GITOPS_CRED_ID  = 'gitlab-token'
        GITOPS_REPO     = 'git.dnt.group/k8s/k8s-gitops.git'
        GITOPS_BRANCH   = 'main'
        KUSTOMIZE_FILE  = 'apps/manage-wifi/frontend/overlays/sit/kustomization.yaml'
        */
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                echo "DC frontend build #${BUILD_NUMBER} → ${DC_JUMP_HOST} -> ${DC_LB_HOST} | DR -> ${DR_LB_HOST}"
            }
        }

        stage('Build Dist for DC') {
            steps {
                retry(2) {
                    sh """
                        export DOCKER_BUILDKIT=0
                        docker build --pull=false --target builder \
                            -t ${DOCKER_IMAGE}:dc-builder-${BUILD_NUMBER} \
                            .
                        rm -rf dc-dist dc-dist.tar.gz && mkdir -p dc-dist
                        CID=\$(docker create ${DOCKER_IMAGE}:dc-builder-${BUILD_NUMBER})
                        docker cp "\$CID:/app/dist/." dc-dist/
                        docker rm "\$CID"
                        printf '{"site":"DC","build":"${BUILD_NUMBER}"}' > dc-dist/site-info.json
                        tar -czf dc-dist.tar.gz -C dc-dist .
                        ls -lh dc-dist.tar.gz
                    """
                }
            }
        }

        stage('Deploy to DC (.246)') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'dc-vm-ssh-wifi',
                    usernameVariable: 'VM_USER',
                    passwordVariable: 'VM_PASS'
                )]) {
                    sh '''
                        set -eu
                        REMOTE_TMP_TGZ="/tmp/dc_fe_${BUILD_NUMBER}.tar.gz"
                        scp -P "${DC_JUMP_PORT}" -o BatchMode=yes -o StrictHostKeyChecking=no \
                            dc-dist.tar.gz "${DC_JUMP_USER}@${DC_JUMP_HOST}:${REMOTE_TMP_TGZ}"

                        export B64_PW
                        B64_PW=$(printf '%s' "$VM_PASS" | base64 | tr -d '\\n')

                        cat <<'PYEOF' | awk '{ gsub(/__B64PW__/, ENVIRON["B64_PW"]); gsub(/__VMUSER__/, ENVIRON["VM_USER"]); gsub(/__BUILD__/, ENVIRON["BUILD_NUMBER"]); gsub(/__TMPTGZ__/, "'"${REMOTE_TMP_TGZ}"'"); gsub(/__LBHOST__/, ENVIRON["DC_LB_HOST"]); print }' | ssh -T -p "${DC_JUMP_PORT}" -o BatchMode=yes -o StrictHostKeyChecking=no "${DC_JUMP_USER}@${DC_JUMP_HOST}" "python3 -"
import base64, os, subprocess, sys, tempfile

b64_pw = "__B64PW__"
pw = base64.b64decode(b64_pw).decode("utf-8")
vm_user = "__VMUSER__"
build_num = "__BUILD__"
jump_tgz = "__TMPTGZ__"
lb_host = "__LBHOST__"

fd, ap = tempfile.mkstemp(prefix="dc_ap_", suffix=".sh")
os.write(fd, b'#!/bin/sh\\nprintf "%s\\n" "$DC_ASKPASS_PW"\\n')
os.close(fd)
os.chmod(ap, 0o700)
env = os.environ.copy()
env.update({"DC_ASKPASS_PW": pw, "SSH_ASKPASS": ap, "SSH_ASKPASS_REQUIRE": "force", "DISPLAY": "none"})

def run_vm_ssh(host, script):
    remote_entry = (
        "IFS= read -r _B && _AP=$(mktemp) && "
        "trap 'rm -f \\"$_AP\\"' EXIT && chmod 700 \\"$_AP\\" && "
        "printf '#!/bin/sh\\\\nprintf %%s \\"%s\\" | base64 -d\\\\n' \\"$_B\\" > \\"$_AP\\" && "
        "SUDO_ASKPASS=\\"$_AP\\" sudo -A bash -s"
    )
    res = subprocess.run(
        ["ssh", "-T", "-o", "StrictHostKeyChecking=no", "-o", "ConnectTimeout=10", f"{vm_user}@{host}", remote_entry],
        input=(b64_pw + "\\n" + script + "\\n").encode("utf-8"),
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env, timeout=180
    )
    sys.stdout.buffer.write(res.stdout)
    if res.returncode != 0:
        raise SystemExit(res.returncode)

try:
    print("==> Copy product-dist.tar.gz sang dc-lb-01")
    remote_vm_tgz = f"/tmp/product-dist-jenkins-{build_num}.tar.gz"
    r_scp = subprocess.run(
        ["scp", "-o", "StrictHostKeyChecking=no", "-o", "ConnectTimeout=10", jump_tgz, f"{vm_user}@{lb_host}:{remote_vm_tgz}"],
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env, timeout=180
    )
    sys.stdout.buffer.write(r_scp.stdout)
    if r_scp.returncode != 0:
        raise SystemExit(r_scp.returncode)

    print("==> Cap nhat /var/www/wifi-portal/product-dist va reload nginx")
    lb_script = f"""set -e
NEW_DIR=/var/www/wifi-portal/product-dist.new-jenkins-{build_num}
BAK_DIR=/var/www/wifi-portal/product-dist.bak-jenkins-{build_num}
rm -rf "$NEW_DIR"
mkdir -p "$NEW_DIR"
tar -xzf {remote_vm_tgz} -C "$NEW_DIR"
chown -R www-data:www-data "$NEW_DIR"
find "$NEW_DIR" -type d -exec chmod 755 {{}} +
find "$NEW_DIR" -type f -exec chmod 644 {{}} +
rm -f {remote_vm_tgz}
if [ -d /var/www/wifi-portal/product-dist ]; then
  mv /var/www/wifi-portal/product-dist "$BAK_DIR"
fi
mv "$NEW_DIR" /var/www/wifi-portal/product-dist
nginx -t && systemctl reload nginx
echo "FRONTEND_NGINX_RELOAD_OK"
"""
    run_vm_ssh(lb_host, lb_script)
finally:
    for p in (ap, jump_tgz):
        try:
            if os.path.exists(p):
                os.remove(p)
        except OSError:
            pass
PYEOF
                        curl -fsS -o /dev/null -w "DC_PUBLIC_ADMIN_HTTP=%{http_code}\n" "${DC_PUBLIC_URL}/admin/login"
                    '''
                }
            }
        }

        /* --- TẠM THỜI COMMENT LUỒNG ĐẨY LÊN SERVER DEV (Docker Hub + GitOps/ArgoCD) ---
        stage('Build Docker Image') {
            steps {
                retry(3) {
                    sh """
                        export DOCKER_BUILDKIT=0
                        docker build --pull=false \
                            -t ${DOCKER_IMAGE}:${IMAGE_TAG}-\${BUILD_NUMBER} \
                            -t ${DOCKER_IMAGE}:${IMAGE_TAG}-latest \
                            .
                    """
                }
            }
        }

        stage('Push to Registry') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'docker-hub-kiakitakk',
                    usernameVariable: 'DOCKER_USER',
                    passwordVariable: 'DOCKER_PASS'
                )]) {
                    sh """
                        echo "\$DOCKER_PASS" | docker login -u "\$DOCKER_USER" --password-stdin
                        docker push ${DOCKER_IMAGE}:${IMAGE_TAG}-\${BUILD_NUMBER}
                        docker push ${DOCKER_IMAGE}:${IMAGE_TAG}-latest
                    """
                }
            }
        }

        stage('Update GitOps') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: GITOPS_CRED_ID,
                    usernameVariable: 'GIT_USER',
                    passwordVariable: 'GIT_TOKEN'
                )]) {
                    sh """
                        rm -rf gitops-tmp
                        AUTH=\$(printf '%s:%s' "\$GIT_USER" "\$GIT_TOKEN" | base64 | tr -d '\\n')
                        git -c http.extraheader="Authorization: Basic \$AUTH" clone https://${GITOPS_REPO} gitops-tmp
                        cd gitops-tmp

                        sed -i 's|newTag:.*|newTag: "${IMAGE_TAG}-${BUILD_NUMBER}"|' ${KUSTOMIZE_FILE}

                        git config user.email "jenkins@phuchoangmai.xyz"
                        git config user.name "Jenkins CI"
                        git add ${KUSTOMIZE_FILE}
                        git diff --cached --quiet || git commit -m "ci: update ${DEPLOYMENT_NAME} to ${IMAGE_TAG}-${BUILD_NUMBER}"
                        git -c http.extraheader="Authorization: Basic \$AUTH" pull --rebase origin ${GITOPS_BRANCH}
                        git -c http.extraheader="Authorization: Basic \$AUTH" push origin ${GITOPS_BRANCH}

                        cd ..
                        rm -rf gitops-tmp
                    """
                }
            }
        }
        --- HẾT PHẦN COMMENT SERVER DEV --- */

        stage('Sync dist to DR standby') {
            steps {
                catchError(
                    buildResult: 'SUCCESS',
                    stageResult: 'UNSTABLE',
                    message: 'DR standby sync failed; DC deployment remains successful'
                ) {
                    withCredentials([usernamePassword(
                        credentialsId: 'dr-vm-ssh-wifi',
                        usernameVariable: 'DR_USER',
                        passwordVariable: 'DR_PASS'
                    )]) {
                        sh '''
                            set -eu

                            SSHPASS="$DR_PASS" sshpass -e scp \
                                -P "${DR_JUMP_PORT}" \
                                -o StrictHostKeyChecking=no \
                                -o ConnectTimeout=10 \
                                dc-dist.tar.gz \
                                "${DR_USER}@${DR_JUMP_HOST}:/tmp/dr_fe_${BUILD_NUMBER}.tar.gz"

                            PYSCRIPT="/tmp/dr_fe_sync_${BUILD_NUMBER}.py"
                            SSHPASS="$DR_PASS" sshpass -e ssh -T \
                                -p "${DR_JUMP_PORT}" \
                                -o StrictHostKeyChecking=no \
                                -o ConnectTimeout=10 \
                                "${DR_USER}@${DR_JUMP_HOST}" \
                                "cat > $PYSCRIPT" <<'PYEOF'
import hashlib, os, re, subprocess, sys

_args = sys.stdin.readline().split()
dr_lb = _args[0]
build_num = _args[1]
jump_tgz = f"/tmp/dr_fe_{build_num}.tar.gz"
marker = "/opt/wifi-dr-kvm/.dr_active"

def run(cmd, *, input_data=None, check=True):
    r = subprocess.run(cmd, input=input_data, stdout=subprocess.PIPE,
                       stderr=subprocess.STDOUT, timeout=240)
    sys.stdout.buffer.write(r.stdout)
    if check and r.returncode:
        raise SystemExit(r.returncode)
    return r

source_hash = hashlib.sha256()
with open(jump_tgz, "rb") as f:
    for chunk in iter(lambda: f.read(1024 * 1024), b""):
        source_hash.update(chunk)
expected_hash = source_hash.hexdigest()

if os.path.exists(marker):
    raise SystemExit("DR is marked active; refusing standby dist update")

ssh_base = [
    "ssh", "-T", "-o", "BatchMode=yes",
    "-o", "StrictHostKeyChecking=no", "-o", "ConnectTimeout=10",
    f"amz@{dr_lb}"
]

remote_tgz = f"/tmp/dr_fe_{build_num}.tar.gz"
run(["scp", "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=no",
     "-o", "ConnectTimeout=10", jump_tgz, f"amz@{dr_lb}:{remote_tgz}"])

guest_lines = [
    "set -eu",
    "build=" + build_num,
    "tgz=" + remote_tgz,
    "web_root=/var/www/wifi-portal",
    'new_dir="$web_root/product-dist.new-jenkins-' + build_num + '"',
    'bak_dir="$web_root/product-dist.bak-jenkins-' + build_num + '"',
    'rm -rf "$new_dir"',
    'mkdir -p "$new_dir"',
    'tar -xzf "$tgz" -C "$new_dir"',
    'rm -f "$tgz"',
    'if [ -d "$web_root/product-dist" ]; then cp -a "$web_root/product-dist" "$bak_dir"; fi',
    'mv "$new_dir" "$web_root/product-dist"',
    "if systemctl is-active --quiet nginx; then",
    "  echo DR_NGINX_ACTIVE_SKIP_RELOAD",
    "fi",
    'echo "DR_STANDBY_DIST_SYNCED build=' + build_num + '"',
]
guest = chr(10).join(guest_lines) + chr(10)
run(ssh_base + ["bash -s"], input_data=guest.encode("utf-8"))

if os.path.exists(marker):
    raise SystemExit("DR failover began during dist sync; inspect manually")

try:
    os.remove(jump_tgz)
except OSError:
    pass
PYEOF

                            echo "${DR_LB_HOST} ${BUILD_NUMBER}" | \
                            SSHPASS="$DR_PASS" sshpass -e ssh -T \
                                -p "${DR_JUMP_PORT}" \
                                -o StrictHostKeyChecking=no \
                                -o ConnectTimeout=10 \
                                "${DR_USER}@${DR_JUMP_HOST}" \
                                "python3 $PYSCRIPT; rm -f $PYSCRIPT"
                        '''
                    }
                }
            }
        }
    }

    post {
        success {
            echo "✅ DC deploy completed; DR standby sync stage finished: build #${BUILD_NUMBER}"
        }
        failure {
            echo "❌ Build/deploy Frontend DC thất bại! Xem log ở trên."
        }
        always {
            sh "rm -rf dc-dist dc-dist.tar.gz && docker rmi ${DOCKER_IMAGE}:dc-builder-${BUILD_NUMBER} || true"
        }
    }
}
