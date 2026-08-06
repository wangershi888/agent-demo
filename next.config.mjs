/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: [
      'playwright',
      '@langchain/core',
      '@langchain/openai',
      '@langchain/langgraph',
      '@langchain/langgraph-sdk',
      '@langchain/langgraph-checkpoint',
      'langchain',
      'langsmith',
      'deepagents',
    ],
    serverActions: {
      bodySizeLimit: '20mb',
    },
  },
};

export default nextConfig;
