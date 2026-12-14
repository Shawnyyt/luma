package com.luma.agent.biz;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@EnableFeignClients(basePackages = "com.luma")
public class LumaAgentBizApplication {

    public static void main(String[] args) {
        SpringApplication.run(LumaAgentBizApplication.class, args);
    }
}
