package com.luma.auth;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@EnableFeignClients(basePackages = "com.luma")
public class LumaAuthApplication {

    public static void main(String[] args) {
        SpringApplication.run(LumaAuthApplication.class, args);
    }

}
