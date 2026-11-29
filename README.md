# Cloud-native personalized learning app frontend repository

React + TypeScript frontend for the personalized learning app

Uses React, TypeScript, Vite, Docker, Nginx


## Kubernetes deployment with Helm

For setup instructions, deployment commands, and local testing with KIND, see [Helm notes](helm/HELM.md).


## CI/CD

The frontend uses GitHub Actions for automated validation, Docker image publication and deployment to Azure Kubernetes Service (AKS).

The workflow is defined in `.github/workflows/ci-cd.yml`.

### Workflow

- **Pull requests to main:** Lint and build the frontend and validate Helm charts.
- **Pushes to main:** Validate the frontend, build and publish the Docker image to Docker Hub, and automatically deploy to staging.
- **Manual workflow execution:** Deploy an existing Docker image to production.

Docker images are tagged using the Git commit SHA, following the build-once, deploy-many principle.

### Production deployment

1. Verify that the staging deployment has completed successfully.
2. Verify the application in the staging environment.
3. Navigate to Actions → Frontend CI/CD → Run workflow in GitHub.
4. Select the `main` branch and execute the workflow.

The production deployment reuses the previously published Docker image without rebuilding it.

### Configuration

The workflow uses the `staging` and `prod` GitHub environments and the following organization-level GitHub secrets:

- `DOCKERHUB_USERNAME`
- `DOCKERHUB_TOKEN`
- `AZURE_CLIENT_ID`
- `AZURE_TENANT_ID`
- `AZURE_SUBSCRIPTION_ID`
- `AKS_RESOURCE_GROUP`
- `AKS_CLUSTER_NAME`

Azure authentication is performed using OpenID Connect (OIDC) and a managed identity.


## Or simply run with Docker

```bash
docker build -t learning-app-ui .
docker run --rm -p 8080:80 learning-app-ui
```

(straight to http://localhost:8080)


### Step by step

- Docker uses Node.js to install dependencies and run the Vite production build

- Vite builds the React application into static HTML, CSS and JavaScript files (dist/)

- Docker copies files into an Nginx image

- Nginx serves the application on port 80 inside the container

- Docker maps container port 80 to localhost:8080

(the final image only needs Nginx, not Node.js)
