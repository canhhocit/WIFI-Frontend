# Deployment Site Header Configuration

## Overview

Mỗi server (DC và DR) trả về HTTP header `X-Deployment-Site` để client biết mình đang hit site nào.

## Cách deploy

### Docker run

```bash
# Trên DC:
docker run -e DEPLOYMENT_SITE=DC -p 80:80 wifi-frontend:latest

# Trên DR:
docker run -e DEPLOYMENT_SITE=DR -p 80:80 wifi-frontend:latest
```

### Docker Compose

```yaml
services:
  frontend:
    image: wifi-frontend:latest
    environment:
      - DEPLOYMENT_SITE=DC   # hoặc DR
    ports:
      - "80:80"
```

### Kubernetes

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: wifi-frontend
spec:
  template:
    spec:
      containers:
      - name: frontend
        image: wifi-frontend:latest
        env:
        - name: DEPLOYMENT_SITE
          value: "DC"   # hoặc "DR" trên DR cluster
```

## Kiểm tra

```bash
curl -I https://wifi-haiphong-uat.duckdns.org/portal | grep X-Deployment-Site
```

Hoặc từ browser console:

```javascript
fetch('/portal').then(r => console.log(r.headers.get('X-Deployment-Site')))
```

## DCC Dashboard Widget

Thêm widget kiểm tra deployment site vào DCC:

```javascript
async function checkDeploymentSite() {
  const res = await fetch('https://wifi-haiphong-uat.duckdns.org/portal', {method: 'HEAD'});
  const site = res.headers.get('X-Deployment-Site') || 'unknown';
  document.getElementById('site-indicator').textContent = site;
  document.getElementById('site-indicator').className = site === 'DC' ? 'badge-dc' : 'badge-dr';
}

setInterval(checkDeploymentSite, 5000);
```
