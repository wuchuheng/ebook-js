#!/bin/bash
# Check npm token is set up correctly in the environment with name NPM_TOKEN
# If the token is not set, exit with error
if [ -z "$NPM_TOKEN" ]; then
# In red color
  echo -e "[\033[31mError\033[0m] NPM_TOKEN is not set. Exiting."
  exit 1
fi

pnpm publish --access public